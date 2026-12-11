import { spawn } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { createConnection, createServer } from 'node:net';
import type { Framework, ShopReply, ShopRequest } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

/** The time limit of a scenario: it starts several processes. */
export const TEST_TIMEOUT_MS = 90_000;

/** The only secret value of the scenarios; it is no credential of anything. */
export const SECRET = 'Foobar123!!';

/** A JSON `POST`. */
export const post = (path: string, body: unknown): ShopRequest => ({ method: 'POST', path, body });

/** A `GET`. */
export const get = (path: string): ShopRequest => ({ method: 'GET', path });

/** What one run of a variant showed. */
export interface VariantRun {
  /** Whether the process listened on its port. */
  readonly isListening: boolean;
  /** The exit code when the process stopped on its own; `null` when the run stopped it. */
  readonly code: number | null;
  /** What it answered to the requests of the run, in their order; empty when it did not listen. */
  readonly replies: readonly ShopReply[];
  /** Everything it wrote to stdout and stderr. */
  readonly output: string;
}

/** What a run sets and sends. */
export interface RunOptions {
  /** Added to the environment of the process. */
  readonly env?: Readonly<Record<string, string>>;
  /** Sent in this order once the process listens. */
  readonly requests?: readonly ShopRequest[];
  /** A log line that follows the last answer: the run waits for it before it stops the process. */
  readonly logged?: RegExp;
}

const START_TIMEOUT_MS = 20_000;
const LOG_TIMEOUT_MS = 3_000;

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
        entry[1] !== undefined && !/^(SHOP_|IS_LOCAL$|LOG_|DEPLOY_ENV$|NODE_ENV$)/.test(entry[0]),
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
 * it did: when it stops on its own, its exit code and output; when it listens, also its answers to
 * the requests, after which the run stops it.
 */
export const runOf = async (
  framework: Framework,
  entry: string,
  options: RunOptions = {},
): Promise<VariantRun> => {
  const port = await freePort();
  const child = spawn(process.execPath, [`dist/${entry}.js`], {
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
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (child.exitCode === null && !(await isListening(port)) && Date.now() < deadline) {
    await sleep(40);
  }
  if (child.exitCode !== null) {
    await exited;
    return { isListening: false, code: child.exitCode, replies: [], output };
  }
  const replies: ShopReply[] = [];
  const hasStarted = await isListening(port);
  if (hasStarted) {
    for (const request of options.requests ?? []) {
      replies.push(await send(`http://127.0.0.1:${String(port)}`, request));
    }
    const logDeadline = Date.now() + LOG_TIMEOUT_MS;
    while (options.logged?.test(output) === false && Date.now() < logDeadline) {
      await sleep(20);
    }
  }
  child.kill('SIGTERM');
  await exited;
  return { isListening: hasStarted, code: null, replies, output };
};

/** How a build tool ended. */
export interface ToolRun {
  readonly code: number | null;
  readonly output: string;
}

/** Runs a tool of the repository (`tsc`, `leyyo-build`) in the folder of an application. */
export const toolOf = (
  framework: Framework,
  tool: string,
  args: readonly string[],
): Promise<ToolRun> =>
  new Promise((resolve) => {
    const child = spawn('npx', [tool, ...args], {
      cwd: apps.folderOf(framework),
      env: { ...baseEnv(), NO_COLOR: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    const collect = (chunk: Buffer): void => {
      output += chunk.toString('utf8');
    };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    child.once('exit', (code) => {
      resolve({ code, output });
    });
  });

/** A line of a file the Leyyo build emitted, by the `file:line` an error gives as its `where`. */
export const emittedLineOf = (where: string): string => {
  const [file = '', line = '0'] = where.split(':');
  return (
    readFileSync(`${apps.folderOf('leyyo')}/${file}`, 'utf8').split('\n')[Number(line) - 1] ?? ''
  );
};

/** The line of the frame of a stack that runs the given function in a file of the build. */
export const frameLineOf = (output: string, name: string, file: string): string | undefined =>
  new RegExp(`at ${name} \\(.*/${file.replaceAll('.', '\\.')}:(\\d+):`).exec(output)?.[1];

/** The developer notes of an application, `.TODO.md` in the folder it runs from. */
export const todoFile = {
  /** Whether the file is there. */
  exists: (framework: Framework): boolean => existsSync(`${apps.folderOf(framework)}/.TODO.md`),
  /** The keys of its entries, in their order; none when the file is not there. */
  keys: (framework: Framework): string[] => {
    const file = `${apps.folderOf(framework)}/.TODO.md`;
    return existsSync(file)
      ? [...readFileSync(file, 'utf8').matchAll(/^- Key: `([^`]+)`$/gm)].map((m) => m[1] ?? '')
      : [];
  },
  /** Its text; empty when the file is not there. */
  text: (framework: Framework): string => {
    const file = `${apps.folderOf(framework)}/.TODO.md`;
    return existsSync(file) ? readFileSync(file, 'utf8') : '';
  },
  /** Removes it, so the next run shows whether that run wrote it. */
  remove: (framework: Framework): void => {
    rmSync(`${apps.folderOf(framework)}/.TODO.md`, { force: true });
  },
};

/** The one JSON line of a Leyyo log whose `message` is the given one, parsed. */
const logLineOf = (output: string, message: string): Record<string, unknown> | undefined => {
  for (const line of output.split('\n')) {
    if (line.startsWith('{') && line.includes(`"message":"${message}"`)) {
      return JSON.parse(line) as Record<string, unknown>;
    }
  }
  return undefined;
};

/** An error as a JSON line of the Leyyo log carries it. */
export interface LoggedError {
  readonly name: string;
  readonly code?: string;
  readonly address?: string;
  readonly where?: string;
  readonly message: string;
  readonly params: Readonly<Record<string, unknown>>;
  readonly items?: readonly LoggedError[];
  /** The stack as logged, with the `Caused by` and `Suppressed` headers of its causes. */
  readonly stack?: string;
}

/** The error of the Leyyo log line with the given message. */
export const loggedErrorOf = (output: string, message: string): LoggedError | undefined =>
  logLineOf(output, message)?.['error'] as LoggedError | undefined;

/** The fields of the Leyyo log line with the given message. */
export const loggedFieldsOf = (
  output: string,
  message: string,
): Readonly<Record<string, unknown>> | undefined =>
  logLineOf(output, message)?.['fields'] as Readonly<Record<string, unknown>> | undefined;
