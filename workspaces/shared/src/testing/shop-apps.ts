import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { createConnection, createServer } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

/** The two applications of a topic, each in its own folder next to its `test/`. */
export type Framework = 'leyyo' | 'nest';

/** A request the scenarios send; `body` is sent as JSON when it is not `undefined`. */
export interface ShopRequest {
  readonly method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  readonly path: string;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
}

/** What an application answered: the status and the body, parsed when it is JSON. */
export interface ShopReply {
  readonly status: number;
  readonly body: unknown;
}

/** How a process that was expected to stop ended. */
export interface ShopExit {
  readonly code: number | null;
  readonly output: string;
}

/** The shared workspace, built before the applications that import it. */
const SHARED = fileURLToPath(new URL('../..', import.meta.url));

/** The newest change of a file below a folder of the shared workspace; `0` when there is none. */
const newestOf = (folder: string): number => {
  try {
    return Math.max(
      0,
      ...readdirSync(join(SHARED, folder), { recursive: true, withFileTypes: true })
        .filter((i) => i.isFile())
        .map((i) => statSync(join(i.parentPath, i.name)).mtimeMs),
    );
  } catch {
    return 0;
  }
};
const START_TIMEOUT_MS = 20_000;
const STOP_TIMEOUT_MS = 5_000;
const run = promisify(execFile);

/** A port nobody listens on now. */
const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address !== null ? address.port : 0;
      server.close(() => {
        resolve(port);
      });
    });
  });

/** Whether something accepts connections on the port. */
const isListening = (port: number): Promise<boolean> =>
  new Promise((resolve) => {
    const socket = createConnection({ port, host: '127.0.0.1' });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => {
      resolve(false);
    });
  });

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** One application running in a process of its own, as `npm start` runs it; `ShopApps` starts it. */
export class ShopApp {
  private _output = '';

  constructor(
    private readonly _child: ChildProcess,
    /** The address of the application, `http://127.0.0.1:{port}`. */
    readonly url: string,
  ) {
    const collect = (chunk: Buffer): void => {
      this._output += chunk.toString('utf8');
    };
    _child.stdout?.on('data', collect);
    _child.stderr?.on('data', collect);
  }

  /** Everything the process wrote to stdout and stderr so far. */
  get output(): string {
    return this._output;
  }

  /**
   * Waits until the output matches, since a log line may follow the answer; the output so far
   * when it does not match in time.
   */
  async outputMatching(pattern: RegExp, timeoutMs = 2_000): Promise<string> {
    const deadline = Date.now() + timeoutMs;
    while (!pattern.test(this._output) && Date.now() < deadline) {
      await sleep(20);
    }
    return this._output;
  }

  /** Sends a request and reads the answer. */
  async send(request: ShopRequest): Promise<ShopReply> {
    const response = await fetch(`${this.url}${request.path}`, {
      method: request.method,
      headers: {
        ...request.headers,
        ...(request.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(request.body === undefined ? {} : { body: JSON.stringify(request.body) }),
    });
    const text = await response.text();
    const isJson = response.headers.get('content-type')?.includes('json') === true;
    return { status: response.status, body: isJson ? (JSON.parse(text) as unknown) : text };
  }

  /** Sends a signal to the process, as Kubernetes sends SIGTERM to a pod; returns at once. */
  signal(signal: NodeJS.Signals): void {
    this._child.kill(signal);
  }

  /** How the process ended: its exit code or signal, once it has exited. */
  exited(): Promise<{ readonly code: number | null; readonly signal: string | null }> {
    if (this._child.exitCode !== null || this._child.signalCode !== null) {
      return Promise.resolve({ code: this._child.exitCode, signal: this._child.signalCode });
    }
    return new Promise((resolve) => {
      this._child.once('exit', (code, signal) => {
        resolve({ code, signal });
      });
    });
  }

  /** Whether the process still runs. */
  get isRunning(): boolean {
    return this._child.exitCode === null && this._child.signalCode === null;
  }

  /** Stops the process and waits until it is gone. */
  stop(): Promise<void> {
    if (this._child.exitCode !== null || this._child.signalCode !== null) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this._child.kill('SIGKILL');
      }, STOP_TIMEOUT_MS);
      this._child.once('exit', () => {
        clearTimeout(timer);
        resolve();
      });
      this._child.kill('SIGTERM');
    });
  }
}

/** The applications of one topic: `leyyo/` and `nest/` in its folder. */
export class ShopApps {
  private readonly _topic: string;

  /** @param topic - The folder of the topic: its `leyyo/`, `nest/` and `suite/`. */
  constructor(topic: URL) {
    this._topic = fileURLToPath(topic);
  }

  /** The folder of an application. */
  folderOf(framework: Framework): string {
    return `${this._topic}${framework}`;
  }

  /**
   * Builds the shared workspace, unless its last build is newer than its sources (suites that run
   * side by side start applications on it), then both applications with their own `npm run build`,
   * as a developer would.
   */
  async build(): Promise<void> {
    if (newestOf('dist') <= newestOf('src')) {
      await run('npm', ['run', 'build'], { cwd: SHARED });
    }
    await Promise.all(
      (['leyyo', 'nest'] as const).map((f) =>
        run('npm', ['run', 'build'], { cwd: this.folderOf(f) }),
      ),
    );
  }

  /**
   * Starts `dist/{entry}.js` of an application on a free port and waits until it listens; `env`
   * adds to the environment of the suite (the servers' keys, the run's topics).
   */
  async start(
    framework: Framework,
    entry = 'main',
    env: Readonly<Record<string, string>> = {},
  ): Promise<ShopApp> {
    const port = await freePort();
    const child = spawn(process.execPath, [`dist/${entry}.js`], {
      cwd: this.folderOf(framework),
      // Both applications read PORT; NO_COLOR keeps Nest's log plain.
      env: { ...process.env, ...env, PORT: String(port), NO_COLOR: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const app = new ShopApp(child, `http://127.0.0.1:${String(port)}`);
    const deadline = Date.now() + START_TIMEOUT_MS;
    while (!(await isListening(port))) {
      if (child.exitCode !== null || Date.now() > deadline) {
        await app.stop();
        throw new Error(`${framework} ${entry} did not start:\n${app.output}`);
      }
      await sleep(50);
    }
    return app;
  }

  /** Runs `dist/{entry}.js` of an application that is expected to stop on its own. */
  async exit(framework: Framework, entry: string): Promise<ShopExit> {
    const port = await freePort();
    const child = spawn(process.execPath, [`dist/${entry}.js`], {
      cwd: this.folderOf(framework),
      env: { ...process.env, PORT: String(port), NO_COLOR: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const app = new ShopApp(child, `http://127.0.0.1:${String(port)}`);
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
    }, START_TIMEOUT_MS);
    const code = await new Promise<number | null>((resolve) => {
      child.once('exit', resolve);
    });
    clearTimeout(timer);
    return { code, output: app.output };
  }
}

/**
 * Reads a value again and again until it is done or the time is up; the last value either way,
 * so the test asserts what it really saw.
 */
export const until = async <T>(
  read: () => Promise<T>,
  isDone: (value: T) => boolean,
  timeoutMs: number,
): Promise<T> => {
  const deadline = Date.now() + timeoutMs;
  let value = await read();
  while (!isDone(value) && Date.now() < deadline) {
    await sleep(100);
    value = await read();
  }
  return value;
};

/** A name nobody used before, for the topics and rows of one run: lowercase letters only. */
export const runName = (): string =>
  Array.from({ length: 8 }, () => 'abcdefghijklmnopqrstuwxyz'[Math.floor(Math.random() * 25)]).join(
    '',
  );
