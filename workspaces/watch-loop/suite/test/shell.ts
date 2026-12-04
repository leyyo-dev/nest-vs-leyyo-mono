// What the loops of both sides share: commands run as a developer's terminal runs them, watch
// commands started and stopped by their own process group.
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';

/** How a command ended: its exit code and everything it wrote. */
export interface Ran {
  readonly command: string;
  readonly code: number;
  readonly output: string;
}

/** An answer of a started application; status 0 when nothing answers on the port. */
export interface Reply {
  readonly status: number;
  readonly body: string;
}

/** What an answer is asked for: a 200 of `path` whose body holds `includes`. */
export interface Probe {
  readonly path: string;
  readonly includes: string;
}

const KEPT_VARIABLES = ['PATH', 'HOME', 'USER', 'SHELL', 'LANG', 'TMPDIR', 'TERM'];

/**
 * The environment of a developer's terminal: nothing of the test runner (`NODE_ENV=test`,
 * `npm_config_workspace` of `npm test -w`) reaches the commands and the applications.
 */
const terminalEnv = (extra: Readonly<Record<string, string>> = {}): NodeJS.ProcessEnv => ({
  ...Object.fromEntries(
    KEPT_VARIABLES.flatMap((name) => {
      const value = process.env[name];
      return value === undefined ? [] : [[name, value]];
    }),
  ),
  ...extra,
});

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** Without the colours of a terminal. */
const plain = (text: string): string =>
  text.replaceAll(new RegExp(`${String.fromCodePoint(27)}\\[[0-9;]*[A-Za-z]`, 'g'), '');

/** Runs a command to its end with its standard input closed; it never throws on a failed exit. */
export const run = (cwd: string, command: string, args: readonly string[]): Promise<Ran> =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      env: terminalEnv(),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    const collect = (chunk: Buffer): void => {
      output += chunk.toString('utf8');
    };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    child.on('error', reject);
    child.on('close', (code) => {
      resolve({ command: [command, ...args].join(' '), code: code ?? -1, output: plain(output) });
    });
  });

/** A port nobody listens on. */
const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const server = createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address !== null ? address.port : 0;
      server.close(() => {
        resolve(port);
      });
    });
  });

const fits = (reply: Reply, probe: Probe): boolean =>
  reply.status === 200 && reply.body.includes(probe.includes);

/** A command that keeps running (`npm run dev`, `nest start --watch`), in a process group of its own. */
export class Running {
  private _output = '';
  private _code: number | undefined;

  constructor(
    private readonly _child: ChildProcess,
    private readonly _url: string,
  ) {
    const collect = (chunk: Buffer): void => {
      this._output += chunk.toString('utf8');
    };
    _child.stdout?.on('data', collect);
    _child.stderr?.on('data', collect);
    _child.on('close', (code) => {
      this._code = code ?? -1;
    });
  }

  /** Where the output stands now; `since` gives what was written after it. */
  mark(): number {
    return this._output.length;
  }

  /** What the command and its children wrote after a mark, without colours. */
  since(mark: number): string {
    return plain(this._output.slice(mark));
  }

  /** Sends a GET; status 0 when nothing answers on the port. */
  async get(path: string): Promise<Reply> {
    try {
      const response = await fetch(`${this._url}${path}`, { headers: { Connection: 'close' } });
      return { status: response.status, body: await response.text() };
    } catch {
      return { status: 0, body: '' };
    }
  }

  /** Whether everything of `patterns` was written after the mark. */
  wrote(mark: number, patterns: readonly RegExp[]): boolean {
    const text = this.since(mark);
    return patterns.every((pattern) => pattern.test(text));
  }

  /**
   * Asks until the answer fits the probe. It gives up one second after the command wrote
   * everything of `cycle` (the end of its round for a save; none given, it only waits) without
   * such an answer, or when the time is up.
   */
  async serves(
    probe: Probe,
    mark: number,
    cycle: readonly RegExp[],
    timeoutMs: number,
  ): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    let cycleEndedAt: number | undefined;
    while (Date.now() < deadline && this._code === undefined) {
      if (fits(await this.get(probe.path), probe)) {
        return true;
      }
      if (cycleEndedAt === undefined && cycle.length > 0 && this.wrote(mark, cycle)) {
        cycleEndedAt = Date.now();
      }
      if (cycleEndedAt !== undefined && Date.now() - cycleEndedAt > 1_000) {
        return false;
      }
      await sleep(50);
    }
    return false;
  }

  /**
   * Waits until everything of `patterns` was written after the mark, then for a quiet moment. A
   * command that wrote nothing more for `idleMs` is not waited for any longer.
   */
  async settled(
    mark: number,
    patterns: readonly RegExp[],
    timeoutMs: number,
    idleMs = timeoutMs,
  ): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    let length = this._output.length;
    let since = Date.now();
    while (!this.wrote(mark, patterns) && Date.now() < deadline && Date.now() - since < idleMs) {
      await sleep(50);
      if (this._output.length !== length) {
        length = this._output.length;
        since = Date.now();
      }
    }
    since = Date.now();
    while (Date.now() - since < 600 && Date.now() < deadline) {
      await sleep(50);
      if (this._output.length !== length) {
        length = this._output.length;
        since = Date.now();
      }
    }
    return this.wrote(mark, patterns);
  }

  /** Stops the command and the children it started: only its own process group. */
  async stop(): Promise<void> {
    const pid = this._child.pid;
    if (pid === undefined || this._code !== undefined) {
      return;
    }
    this._signal(pid, 'SIGTERM');
    if (!(await this._ended(5_000))) {
      this._signal(pid, 'SIGKILL');
      await this._ended(5_000);
    }
  }

  private async _ended(timeoutMs: number): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    while (this._code === undefined && Date.now() < deadline) {
      await sleep(50);
    }
    return this._code !== undefined;
  }

  private _signal(pid: number, signal: NodeJS.Signals): void {
    try {
      process.kill(-pid, signal);
    } catch {
      // The group is gone already.
    }
  }
}

/** Starts a command that keeps running, with `PORT` set to a free port. */
export const start = async (
  cwd: string,
  command: string,
  args: readonly string[],
  extra: Readonly<Record<string, string>> = {},
): Promise<Running> => {
  const port = await freePort();
  const child = spawn(command, args, {
    cwd,
    env: terminalEnv({ PORT: String(port), ...extra }),
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  });
  return new Running(child, `http://127.0.0.1:${String(port)}`);
};

/** The lines of a text without blank lines and comments. */
export const codeLinesOf = (text: string): string[] => {
  let isInBlock = false;
  const lines: string[] = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (isInBlock) {
      isInBlock = !line.includes('*/');
    } else if (line.startsWith('/*')) {
      isInBlock = !line.includes('*/');
    } else if (line !== '' && !line.startsWith('//')) {
      lines.push(line);
    }
  }
  return lines;
};
