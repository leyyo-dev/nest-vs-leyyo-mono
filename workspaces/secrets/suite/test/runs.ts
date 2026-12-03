import { spawn } from 'node:child_process';
import { createConnection, createServer } from 'node:net';
import type { Framework, ShopReply, ShopRequest } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

/** The time limit of a scenario: it starts several processes. */
export const TEST_TIMEOUT_MS = 90_000;

/** The only secret value of the scenarios; it is no credential of anything. */
export const SECRET = 'Foobar123!!';

/** The second secret, made of the first. */
export const SECRET_KEY = `${SECRET}-key`;

/** The two secrets as the environment of both applications gives them. */
export const STORE_ENV = { STORE_DB_PASSWORD: SECRET, STORE_API_KEY: SECRET_KEY };

/** A JSON `POST`. */
export const post = (path: string, body?: unknown): ShopRequest => ({ method: 'POST', path, body });

/** A `GET`. */
export const get = (path: string): ShopRequest => ({ method: 'GET', path });

/** One request of a run: the answer, and what the process wrote from the request to the next one. */
export interface Step {
  readonly reply: ShopReply;
  readonly log: string;
}

/** What one run of an entry point showed. */
export interface Run {
  /** Whether the process listened on its port. */
  readonly isListening: boolean;
  /** The exit code when the process stopped on its own; `null` when the run stopped it. */
  readonly code: number | null;
  /** What it wrote before the first request. */
  readonly startLog: string;
  /** The requests of the run, in their order; empty when it did not listen. */
  readonly steps: readonly Step[];
  /** Everything it wrote to stdout and stderr. */
  readonly output: string;
}

/** What a run sets and sends. */
export interface RunOptions {
  /** Added to the environment of the process. */
  readonly env?: Readonly<Record<string, string>>;
  /** Options of Node.js, before the entry point. */
  readonly nodeArgs?: readonly string[];
  /** Sent in this order once the process listens. */
  readonly requests?: readonly ShopRequest[];
  /** Runs after the requests, while the process is alive, with its process id. */
  readonly during?: (pid: number) => Promise<void>;
  /** The last request ends the process: the run waits for its exit instead of stopping it. */
  readonly isEnding?: boolean;
}

const START_TIMEOUT_MS = 20_000;
const EXIT_TIMEOUT_MS = 10_000;
const QUIET_MS = 150;
const SETTLE_TIMEOUT_MS = 2_000;

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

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

/** The environment of the suite without the keys the scenarios decide themselves. */
const baseEnv = (): Record<string, string> =>
  Object.fromEntries(
    Object.entries(process.env).filter(
      (entry): entry is [string, string] =>
        entry[1] !== undefined &&
        !/^(SHOP_|STORE_|IS_LOCAL$|LOG_|DEPLOY_ENV$|NODE_ENV$)/.test(entry[0]),
    ),
  );

const send = async (url: string, request: ShopRequest): Promise<ShopReply> => {
  const response = await fetch(`${url}${request.path}`, {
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
};

/**
 * Starts `dist/{entry}.js` of an application in its folder, as `npm start` does, and reports what
 * it did: when it stops on its own, its exit code and output; when it listens, its answers and
 * what it wrote after each request (the run waits until the process is quiet before the next one).
 */
export const runOf = async (
  framework: Framework,
  entry: string,
  options: RunOptions = {},
): Promise<Run> => {
  const port = await freePort();
  const child = spawn(process.execPath, [...(options.nodeArgs ?? []), `dist/${entry}.js`], {
    cwd: apps.folderOf(framework),
    // Leyyo reads PRJ_PORT, the Nest application PORT; NO_COLOR keeps Nest's log plain.
    env: {
      ...baseEnv(),
      ...options.env,
      PRJ_PORT: String(port),
      PORT: String(port),
      NO_COLOR: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  const collect = (chunk: Buffer): void => {
    output += chunk.toString('utf8');
  };
  child.stdout.on('data', collect);
  child.stderr.on('data', collect);
  const exited = new Promise<number | null>((resolve) => {
    child.once('exit', resolve);
  });
  /** Waits until the process wrote nothing for a moment. */
  const settle = async (): Promise<void> => {
    const deadline = Date.now() + SETTLE_TIMEOUT_MS;
    let seen = -1;
    while (seen !== output.length && Date.now() < deadline) {
      seen = output.length;
      await sleep(QUIET_MS);
    }
  };
  const startDeadline = Date.now() + START_TIMEOUT_MS;
  while (child.exitCode === null && !(await isListening(port)) && Date.now() < startDeadline) {
    await sleep(40);
  }
  if (child.exitCode !== null) {
    await exited;
    return { isListening: false, code: child.exitCode, startLog: output, steps: [], output };
  }
  const hasStarted = await isListening(port);
  await settle();
  const startLog = output;
  const replies: ShopReply[] = [];
  const froms: number[] = [];
  const ends: number[] = [];
  if (hasStarted) {
    for (const request of options.requests ?? []) {
      froms.push(output.length);
      replies.push(await send(`http://127.0.0.1:${String(port)}`, request));
      await settle();
      ends.push(output.length);
    }
    if (child.pid !== undefined) {
      await options.during?.(child.pid);
    }
  }
  let code: number | null = null;
  if (options.isEnding === true) {
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
    }, EXIT_TIMEOUT_MS);
    code = await exited;
    clearTimeout(timer);
    // What the ending process wrote belongs to its last request.
    ends[ends.length - 1] = output.length;
  } else {
    child.kill('SIGTERM');
    await exited;
  }
  const steps = replies.map((reply, index) => ({
    reply,
    log: output.slice(froms[index], ends[index]),
  }));
  return { isListening: hasStarted, code, startLog, steps, output };
};

/** The JSON lines of a log (Leyyo, pino), parsed; other lines are left out. */
export const jsonLinesOf = (log: string): Record<string, unknown>[] =>
  log
    .split('\n')
    .filter((line) => line.startsWith('{'))
    .map((line) => JSON.parse(line) as Record<string, unknown>);

/** The JSON line of a Leyyo log whose `message` is the given one. */
export const lineOf = (log: string, message: string): Record<string, unknown> | undefined =>
  jsonLinesOf(log).find((line) => line['message'] === message);
