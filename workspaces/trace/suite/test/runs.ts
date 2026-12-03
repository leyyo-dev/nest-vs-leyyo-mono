import { spawn } from 'node:child_process';
import { createConnection, createServer, type Server } from 'node:net';
import type { Framework } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

/** The time limit of a scenario or of the runs a file starts first. */
export const TEST_TIMEOUT_MS = 120_000;

/** A request of a run, under the name the scenarios ask for it by. */
export interface TraceRequest {
  readonly name: string;
  /** The path with its query, e.g. `/orders/o-1001/checkout?notify=…`. */
  readonly path: string;
  readonly body: unknown;
  /** The `Correlation-Id` the caller sends; none without it. */
  readonly correlationId?: string;
}

/** What the caller of a request got. */
interface TraceReply {
  readonly status: number;
  /** The reason phrase of the status line. */
  readonly statusText: string;
  /** The body, parsed when it is JSON. */
  readonly body: unknown;
  /** The body as it was sent. */
  readonly text: string;
  /** The headers of the answer, their names in lowercase. */
  readonly headers: Readonly<Record<string, string>>;
}

/** One request of a run: the answer, and what the process wrote from the request to the next one. */
export interface Step {
  readonly reply: TraceReply;
  readonly log: string;
}

/** What one run of an entry point showed. */
export interface Run {
  /** The port of the stock server the application was given. */
  readonly stockPort: number;
  /** The requests of the run, by their names. */
  readonly steps: Readonly<Record<string, Step>>;
  /** Everything the process wrote to stdout and stderr. */
  readonly output: string;
}

/** What a run sets and sends. */
export interface RunOptions {
  /** Added to the environment of the process. */
  readonly env?: Readonly<Record<string, string>>;
  /** Sent in this order once the process listens. */
  readonly requests: readonly TraceRequest[];
  /** Whether a stock server listens on the port the application is given; nobody without it. */
  readonly isStockUp?: boolean;
}

const START_TIMEOUT_MS = 20_000;
const QUIET_MS = 150;
const SETTLE_TIMEOUT_MS = 2_000;

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** A server on a free port of 127.0.0.1 that accepts connections and says nothing. */
const listen = (): Promise<{ readonly server: Server; readonly port: number }> =>
  new Promise((resolve, reject) => {
    const server = createServer((socket) => {
      socket.on('error', () => undefined);
      socket.end();
    });
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve({ server, port: typeof address === 'object' && address !== null ? address.port : 0 });
    });
  });

const close = (server: Server): Promise<void> =>
  new Promise((resolve) => {
    server.close(() => {
      resolve();
    });
  });

/** A port nobody listens on now. */
const freePort = async (): Promise<number> => {
  const { server, port } = await listen();
  await close(server);
  return port;
};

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
        !/^(SHOP_|STOCK_|IS_LOCAL$|LOG_|DEPLOY_ENV$|NODE_ENV$|CORRELATION)/.test(entry[0]),
    ),
  );

const send = async (url: string, request: TraceRequest): Promise<TraceReply> => {
  const response = await fetch(`${url}${request.path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(request.correlationId === undefined ? {} : { 'Correlation-Id': request.correlationId }),
    },
    body: JSON.stringify(request.body),
  });
  const text = await response.text();
  const isJson = response.headers.get('content-type')?.includes('json') === true;
  return {
    status: response.status,
    statusText: response.statusText,
    body: isJson ? (JSON.parse(text) as unknown) : text,
    text,
    headers: Object.fromEntries(response.headers),
  };
};

/**
 * Starts `dist/{entry}.js` of an application in its folder, as `npm start` does, with
 * `NODE_ENV=production`, sends the requests one after the other and reports each answer with what
 * the process wrote for it (the run waits until the process is quiet before the next request).
 */
export const runOf = async (
  framework: Framework,
  entry: string,
  options: RunOptions,
): Promise<Run> => {
  const port = await freePort();
  const stock = options.isStockUp === true ? await listen() : undefined;
  const stockPort = stock?.port ?? (await freePort());
  const child = spawn(process.execPath, [`dist/${entry}.js`], {
    cwd: apps.folderOf(framework),
    // Leyyo reads PRJ_PORT, the Nest application PORT; NO_COLOR keeps Nest's log plain.
    env: {
      ...baseEnv(),
      NODE_ENV: 'production',
      ...options.env,
      STOCK_PORT: String(stockPort),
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
  const exited = new Promise<void>((resolve) => {
    child.once('exit', () => {
      resolve();
    });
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
  const steps: Record<string, Step> = {};
  try {
    const deadline = Date.now() + START_TIMEOUT_MS;
    while (child.exitCode === null && !(await isListening(port)) && Date.now() < deadline) {
      await sleep(40);
    }
    if (child.exitCode === null && (await isListening(port))) {
      await settle();
      for (const request of options.requests) {
        const from = output.length;
        const reply = await send(`http://127.0.0.1:${String(port)}`, request);
        await settle();
        steps[request.name] = { reply, log: output.slice(from) };
      }
    }
  } finally {
    child.kill('SIGTERM');
    await exited;
    if (stock !== undefined) {
      await close(stock.server);
    }
  }
  return { stockPort, steps, output };
};

/** The JSON lines of a log, parsed; other lines are left out. */
export const jsonLinesOf = (log: string): Record<string, unknown>[] =>
  log
    .split('\n')
    .filter((line) => line.startsWith('{'))
    .map((line) => JSON.parse(line) as Record<string, unknown>);

/** The lines of a log that are not empty. */
export const linesOf = (log: string): string[] => log.split('\n').filter((line) => line !== '');
