// What the journeys of both sides share: commands run as a developer's terminal runs them,
// processes started and stopped by their own process group, files counted.
import { spawn, type ChildProcess } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:net';

/** How a command ended: its exit code, everything it wrote and how long it took. */
export interface Ran {
  readonly command: string;
  readonly code: number;
  readonly output: string;
  /** Wall clock of the command on this machine; indicative, never asserted. */
  readonly ms: number;
}

/** An answer of a started application. */
export interface Reply {
  readonly status: number;
  readonly body: string;
}

/** Files and their lines without blanks and comments. */
export interface CodeSize {
  readonly files: number;
  readonly lines: number;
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

export const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** Without the colours of a terminal. */
const plain = (text: string): string =>
  text.replaceAll(new RegExp(`${String.fromCodePoint(27)}\\[[0-9;]*[A-Za-z]`, 'g'), '');

/** Runs a command to its end with its standard input closed; it never throws on a failed exit. */
export const run = (
  cwd: string,
  command: string,
  args: readonly string[],
  extra: Readonly<Record<string, string>> = {},
): Promise<Ran> =>
  new Promise((resolve, reject) => {
    const startedAt = performance.now();
    const child = spawn(command, args, {
      cwd,
      env: terminalEnv(extra),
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
      resolve({
        command: [command, ...args].join(' '),
        code: code ?? -1,
        output: plain(output),
        ms: Math.round(performance.now() - startedAt),
      });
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

/** A command that keeps running (`npm run dev`, `node dist/main.js`), in a process group of its own. */
export class Running {
  private _output = '';
  private _code: number | undefined;

  constructor(
    private readonly _child: ChildProcess,
    /** `http://127.0.0.1:{port}` of the application the command serves. */
    readonly url: string,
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

  /** Everything the command and its children wrote so far, without colours. */
  get output(): string {
    return plain(this._output);
  }

  /** The exit code once the command ended by itself. */
  get code(): number | undefined {
    return this._code;
  }

  /** Sends a request; status 0 when nothing answers on the port. */
  async send(method: string, path: string, body?: unknown): Promise<Reply> {
    try {
      const response = await fetch(`${this.url}${path}`, {
        method,
        ...(body === undefined
          ? {}
          : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
      });
      return { status: response.status, body: await response.text() };
    } catch {
      return { status: 0, body: '' };
    }
  }

  /** Asks again and again until the answer fits or the time is up; the last answer either way. */
  async until(path: string, isDone: (reply: Reply) => boolean, timeoutMs: number): Promise<Reply> {
    const deadline = Date.now() + timeoutMs;
    let reply = await this.send('GET', path);
    while (!isDone(reply) && Date.now() < deadline && this._code === undefined) {
      await sleep(150);
      reply = await this.send('GET', path);
    }
    return reply;
  }

  /** Waits until the output matches; the output so far when it does not in time. */
  async outputMatching(pattern: RegExp, timeoutMs: number): Promise<string> {
    const deadline = Date.now() + timeoutMs;
    while (!pattern.test(this.output) && Date.now() < deadline) {
      await sleep(50);
    }
    return this.output;
  }

  /** Waits for the command to end by itself; `undefined` when it still runs after the time. */
  async ended(timeoutMs: number): Promise<number | undefined> {
    const deadline = Date.now() + timeoutMs;
    while (this._code === undefined && Date.now() < deadline) {
      await sleep(50);
    }
    return this._code;
  }

  /** Stops the command and the children it started: only its own process group. */
  async stop(): Promise<void> {
    const pid = this._child.pid;
    if (pid === undefined || this._code !== undefined) {
      return;
    }
    this._signal(pid, 'SIGTERM');
    if ((await this.ended(5_000)) === undefined) {
      this._signal(pid, 'SIGKILL');
      await this.ended(5_000);
    }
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

const SKIPPED_FOLDERS = new Set(['node_modules', '.git', 'dist']);

/** Every file below a folder, relative to it, without `node_modules`, `.git` and `dist`. */
export const filesOf = (root: string, below = ''): string[] =>
  readdirSync(`${root}/${below}`)
    .sort()
    .flatMap((name) => {
      const path = below === '' ? name : `${below}/${name}`;
      if (SKIPPED_FOLDERS.has(name)) {
        return [];
      }
      return statSync(`${root}/${path}`).isDirectory() ? filesOf(root, path) : [path];
    });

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

/** Whether a file of a project is a test. */
export const isTest = (path: string): boolean => /\.(test|spec|e2e-spec)\.ts$/.test(path);

/** Whether a file of a project is code of the application. */
export const isSource = (path: string): boolean =>
  path.startsWith('src/') && path.endsWith('.ts') && !isTest(path);

/** The size of some files of a project. */
export const sizeOf = (root: string, paths: readonly string[]): CodeSize => ({
  files: paths.length,
  lines: paths.reduce(
    (sum, path) => sum + codeLinesOf(readFileSync(`${root}/${path}`, 'utf8')).length,
    0,
  ),
});

/** What `npm install` left in a project. */
export interface Installed {
  /** `dependencies` of package.json. */
  readonly runtime: number;
  /** `devDependencies` of package.json. */
  readonly development: number;
  /** Packages of `package-lock.json`, the project itself not counted. */
  readonly packages: number;
  /** `du -sk node_modules`, in megabytes; indicative. */
  readonly megabytes: number;
}

/** Reads what is installed in a project from its package.json, its lock file and its disk. */
export const installedOf = async (root: string): Promise<Installed> => {
  const manifest = JSON.parse(readFileSync(`${root}/package.json`, 'utf8')) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  const lock = JSON.parse(readFileSync(`${root}/package-lock.json`, 'utf8')) as {
    packages: Record<string, unknown>;
  };
  const disk = await run(root, 'du', ['-sk', 'node_modules']);
  return {
    runtime: Object.keys(manifest.dependencies ?? {}).length,
    development: Object.keys(manifest.devDependencies ?? {}).length,
    packages: Object.keys(lock.packages).filter((path) => path !== '').length,
    megabytes: Math.round(Number.parseInt(disk.output, 10) / 1024),
  };
};
