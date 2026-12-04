import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createConnection, createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Framework, ShopReply, ShopRequest } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

/** The time limit of a scenario: it starts several processes. */
export const TEST_TIMEOUT_MS = 90_000;

/** The only secret value of the scenarios; it is no credential of anything. */
export const SECRET = 'Foobar123!!';

/** The key of the supplier, made of it: the schema of every row wants it to end with `-key`. */
const SECRET_KEY = `${SECRET}-key`;

/** The key of the mail service, made of it. */
export const MAIL_KEY = `${SECRET}-mail`;

/** The address of the supplier. */
export const SUPPLIER_URL = 'https://supplier.velo.example/api';

/** The three keys without a default, as every row needs them to start. */
export const REQUIRED = {
  SHOP_SUPPLIER_URL: SUPPLIER_URL,
  SHOP_DB_PASSWORD: SECRET,
  SHOP_SUPPLIER_KEY: SECRET_KEY,
};

/** The rows of the topic: four forms of `@nestjs/config` and the `@Config` section of Leyyo. */
export const ROWS = ['plain', 'joi', 'validate', 'zod', 'leyyo'] as const;

/** One row. */
export type Row = (typeof ROWS)[number];

/** The rows that check the environment at the start. */
export const CHECKED = ['joi', 'validate', 'zod', 'leyyo'] as const;

/** A `GET`. */
export const get = (path: string): ShopRequest => ({ method: 'GET', path });

/** A `POST` without a body. */
export const post = (path: string): ShopRequest => ({ method: 'POST', path });

/** What one run of an entry point showed. */
export interface Run {
  /** Whether the process listened on its TCP port. */
  readonly isListening: boolean;
  /** The exit code when the process stopped on its own; `null` when the run stopped it. */
  readonly code: number | null;
  /** The answers of the requests, in their order; empty when it did not listen. */
  readonly replies: readonly ShopReply[];
  /** Everything it wrote to stdout and stderr. */
  readonly output: string;
}

/** What a run sets and sends. */
export interface RunOptions {
  /** Added to the environment of the process. */
  readonly env?: Readonly<Record<string, string>>;
  /** Options of Node.js, before the entry point. */
  readonly nodeArgs?: readonly string[];
  /** The folder the process runs in; the folder of the application by default. */
  readonly cwd?: string;
  /** Sent in this order once the process listens. */
  readonly requests?: readonly ShopRequest[];
  /** `SHOP_PORT` as given, instead of a free port: the run then waits for `started` or the exit. */
  readonly port?: string;
  /** With `port`: what the process writes once it has started. */
  readonly started?: RegExp;
}

const START_TIMEOUT_MS = 20_000;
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
        !/^(SHOP_|PRJ_|PORT$|IS_LOCAL$|LOG_|DEPLOY_ENV$|NODE_ENV$)/.test(entry[0]),
    ),
  );

const send = async (url: string, request: ShopRequest): Promise<ShopReply> => {
  const response = await fetch(`${url}${request.path}`, { method: request.method });
  const text = await response.text();
  const isJson = response.headers.get('content-type')?.includes('json') === true;
  return { status: response.status, body: isJson ? (JSON.parse(text) as unknown) : text };
};

/**
 * Starts `dist/{entry}.js` of an application, as `npm start` does, and reports what it did: when
 * it stops on its own, its exit code and output; when it listens, its answers and its output.
 */
export const runOf = async (
  framework: Framework,
  entry: string,
  options: RunOptions = {},
): Promise<Run> => {
  const port = await freePort();
  const script = join(apps.folderOf(framework), 'dist', `${entry}.js`);
  const child = spawn(process.execPath, [...(options.nodeArgs ?? []), script], {
    cwd: options.cwd ?? apps.folderOf(framework),
    // Both sides read SHOP_PORT; NO_COLOR keeps Nest's log plain.
    env: {
      ...baseEnv(),
      ...options.env,
      SHOP_PORT: options.port ?? String(port),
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
  const hasStartedBy = async (): Promise<boolean> =>
    options.port === undefined ? isListening(port) : (options.started ?? /^\b$/).test(output);
  const startDeadline = Date.now() + START_TIMEOUT_MS;
  while (child.exitCode === null && !(await hasStartedBy()) && Date.now() < startDeadline) {
    await sleep(40);
  }
  if (child.exitCode !== null) {
    await exited;
    return { isListening: false, code: child.exitCode, replies: [], output };
  }
  const hasStarted = await isListening(port);
  await settle();
  const replies: ShopReply[] = [];
  if (hasStarted) {
    for (const request of options.requests ?? []) {
      replies.push(await send(`http://127.0.0.1:${String(port)}`, request));
      await settle();
    }
  }
  child.kill('SIGTERM');
  await exited;
  return { isListening: hasStarted, code: null, replies, output };
};

/** Starts the entry point of a row: `{row}.main` of the NestJS application, `config.main` of the Leyyo one. */
export const rowOf = (row: Row, options: RunOptions = {}): Promise<Run> =>
  row === 'leyyo' ? runOf('leyyo', 'config.main', options) : runOf('nest', `${row}.main`, options);

/** One run per row with the same options, by row. */
export const rowsOf = async (
  options: RunOptions = {},
  rows: readonly Row[] = ROWS,
): Promise<Record<Row, Run>> => {
  const runs = await Promise.all(rows.map((row) => rowOf(row, options)));
  return Object.fromEntries(rows.map((row, index) => [row, runs[index]])) as Record<Row, Run>;
};

/** The body of an answer of a run, as a record of its fields. */
export const bodyOf = (run: Run, index: number): Record<string, unknown> => {
  const reply = run.replies[index];
  if (reply?.status !== 200) {
    throw new Error(`the run has no such answer:\n${run.output}`);
  }
  return reply.body as Record<string, unknown>;
};

/** The JSON lines of a Leyyo log, parsed; other lines are left out. */
export const jsonLinesOf = (log: string): Record<string, unknown>[] =>
  log
    .split('\n')
    .filter((line) => line.startsWith('{'))
    .map((line) => JSON.parse(line) as Record<string, unknown>);

/** An error of a Leyyo log line, as far as the scenarios read it. */
export interface LeyyoError {
  readonly name?: string;
  readonly code?: string;
  readonly message?: string;
  readonly params?: { readonly count?: number; readonly fix?: string };
  readonly items?: readonly LeyyoError[];
}

/** The error a Leyyo start failed with; `undefined` when the log has no such line. */
export const leyyoStartErrorOf = (run: Run): LeyyoError | undefined =>
  jsonLinesOf(run.output).find((l) => l['message'] === 'application start failed')?.['error'] as
    LeyyoError | undefined;

/** The `fix` of the `ConfigLoadError` a Leyyo start failed with: one line per key. */
export const leyyoKeysOf = (run: Run): string[] =>
  (leyyoStartErrorOf(run)?.params?.fix ?? '').split('\n').slice(1);

/** What a row wrote without the lines of its stacks. */
export const linesOf = (run: Run): string =>
  run.output
    .split('\n')
    .filter((line) => !/^\s+at /.test(line))
    .join('\n');

/** A folder of its own for a run, with the files given by their paths; removed by `dispose`. */
export const folderOf = (
  files: Readonly<Record<string, string>>,
): {
  readonly path: string;
  readonly has: (file: string) => boolean;
  readonly dispose: () => void;
} => {
  const path = mkdtempSync(join(tmpdir(), 'nvl-config-'));
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(join(path, file, '..'), { recursive: true });
    writeFileSync(join(path, file), text);
  }
  return {
    path,
    has: (file) => existsSync(join(path, file)),
    dispose: () => {
      rmSync(path, { recursive: true, force: true });
    },
  };
};

/** How a build tool ended. */
export interface ToolRun {
  readonly code: number | null;
  readonly output: string;
}

/** Runs `tsc` of the repository on a project of an application. */
export const tscOf = (framework: Framework, project: string): Promise<ToolRun> =>
  new Promise((resolve) => {
    const child = spawn('npx', ['tsc', '-p', project], {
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
