import { spawn, type ChildProcess } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import { createServer as createHttpServer, type IncomingHttpHeaders } from 'node:http';
import { createConnection, createServer } from 'node:net';
import type { Framework } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

/** The time limit of the runs a file starts first. */
export const RUNS_TIMEOUT_MS = 400_000;

/**
 * A column of the tables: Leyyo, NestJS with its JSON logger (`nest-json` as first written, the
 * fields inside the message; `nest-json-documented` with the call of the "Logger" page, the fields
 * after the message), NestJS with nestjs-pino and ECS.
 */
export type Row = 'leyyo' | 'nest-json' | 'nest-json-documented' | 'nest-pino';

/** A parsed JSON line of a process. */
export type Line = Record<string, unknown>;

/** What the caller of a request got. */
interface Reply {
  readonly status: number;
  readonly body: unknown;
  /** The `Correlation-Id` header of the answer; `undefined` without one. */
  readonly correlationId: string | undefined;
}

/** What one service of a row wrote. */
interface ServiceOutput {
  /** The lines that are a JSON object, in the order they were written. */
  readonly lines: readonly Line[];
  /** The lines that are not JSON (the first lines of NestJS, warnings of Node.js). */
  readonly otherLines: readonly string[];
}

/** What the run of a row showed. */
export interface Run {
  /** The `Correlation-Id` the suite sent with each request. */
  readonly ids: { readonly ok: string; readonly outOfStock: string; readonly broken: string };
  readonly replies: { readonly ok: Reply; readonly outOfStock: Reply; readonly broken: Reply };
  readonly orders: ServiceOutput;
  readonly stock: ServiceOutput;
}

/** How a row starts its two services. */
interface RowSetup {
  readonly framework: Framework;
  /** The options of Node.js before the entry, as the start scripts of the application have them. */
  readonly nodeOptions: readonly string[];
  readonly ordersEntry: string;
  readonly stockEntry: string;
}

const NEST_OPTIONS = [
  '--experimental-loader=@opentelemetry/instrumentation/hook.mjs',
  '--require',
  '@opentelemetry/auto-instrumentations-node/register',
];

const ROWS: Readonly<Record<Row, RowSetup>> = {
  leyyo: {
    framework: 'leyyo',
    nodeOptions: ['--import', '@leyyo/app-otel/register'],
    ordersEntry: 'orders.main',
    stockEntry: 'stock.main',
  },
  'nest-json': {
    framework: 'nest',
    nodeOptions: NEST_OPTIONS,
    ordersEntry: 'orders.main',
    stockEntry: 'stock.main',
  },
  'nest-json-documented': {
    framework: 'nest',
    nodeOptions: NEST_OPTIONS,
    ordersEntry: 'orders.documented.main',
    stockEntry: 'stock.documented.main',
  },
  'nest-pino': {
    framework: 'nest',
    nodeOptions: NEST_OPTIONS,
    ordersEntry: 'orders.pino.main',
    stockEntry: 'stock.pino.main',
  },
};

/** The customer of every request, the `sub` of the token. */
export const USER = 'ada-customer';
/** The address of the customer in every body. */
export const EMAIL = 'ada@velo.example';

/** What a run names after itself: its Kafka topic domain and the consumer group of the Nest rows. */
export const domainOf = (row: Row, run: string): string => `nvl-logs-${run}-${row}`;

const START_TIMEOUT_MS = 40_000;
const EVENT_TIMEOUT_MS = 60_000;
const STOP_TIMEOUT_MS = 10_000;

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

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

/** The environment of the suite without the keys a run decides itself. */
const baseEnv = (): Record<string, string> =>
  Object.fromEntries(
    Object.entries(process.env).filter(
      (entry): entry is [string, string] =>
        entry[1] !== undefined &&
        !/^(SHOP_|STOCK_|SHELF_|IS_LOCAL$|LOG_|DEPLOY_ENV$|NODE_ENV$|OTEL_|SAMPLE_)/.test(entry[0]),
    ),
  );

const encode = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString('base64url');

/** An HS256 access token (RFC 9068) of the customer, valid for five minutes, signed with the key. */
const tokenOf = (key: string): string => {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: 'https://id.velo.example',
    aud: 'velo-shop',
    iat: now,
    exp: now + 300,
    sub: USER,
  };
  const text = `${encode({ alg: 'HS256', typ: 'at+jwt' })}.${encode(claims)}`;
  return `${text}.${createHmac('sha256', key).update(text).digest('base64url')}`;
};

/** A started service: its process and what it wrote so far. */
class Service {
  private _output = '';
  private readonly _exited: Promise<void>;

  constructor(
    private readonly _child: ChildProcess,
    readonly port: number,
  ) {
    const collect = (chunk: Buffer): void => {
      this._output += chunk.toString('utf8');
    };
    _child.stdout?.on('data', collect);
    _child.stderr?.on('data', collect);
    this._exited = new Promise((resolve) => {
      _child.once('exit', () => {
        resolve();
      });
    });
  }

  get output(): string {
    return this._output;
  }

  /** Waits until the service listens; throws with its output when it does not. */
  async listening(name: string): Promise<void> {
    const deadline = Date.now() + START_TIMEOUT_MS;
    while (!(await isListening(this.port))) {
      if (this._child.exitCode !== null || Date.now() > deadline) {
        await this.stop();
        throw new Error(`${name} did not start:\n${this._output}`);
      }
      await sleep(50);
    }
  }

  /** Waits until the output matches, at most the time given; whether it did. */
  async wrote(pattern: RegExp, timeoutMs: number): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    while (!pattern.test(this._output) && Date.now() < deadline) {
      await sleep(100);
    }
    return pattern.test(this._output);
  }

  /** Stops the process with SIGTERM, as Kubernetes does, and waits until it is gone. */
  async stop(): Promise<void> {
    if (this._child.exitCode !== null || this._child.signalCode !== null) {
      return;
    }
    const timer = setTimeout(() => {
      this._child.kill('SIGKILL');
    }, STOP_TIMEOUT_MS);
    this._child.kill('SIGTERM');
    await this._exited;
    clearTimeout(timer);
  }

  /** The output split into its JSON lines and the rest. */
  split(): ServiceOutput {
    const lines: Line[] = [];
    const otherLines: string[] = [];
    for (const text of this._output.split('\n')) {
      if (text === '') {
        continue;
      }
      let parsed: unknown;
      try {
        parsed = text.startsWith('{') ? JSON.parse(text) : undefined;
      } catch {
        parsed = undefined;
      }
      if (typeof parsed === 'object' && parsed !== null) {
        lines.push(parsed as Line);
      } else {
        otherLines.push(text);
      }
    }
    return { lines, otherLines };
  }
}

const start = (
  setup: RowSetup,
  entry: string,
  port: number,
  env: Record<string, string>,
): Service => {
  const child = spawn(process.execPath, [...setup.nodeOptions, `dist/${entry}.js`], {
    cwd: apps.folderOf(setup.framework),
    // Both applications read PORT; NO_COLOR keeps Nest's log plain.
    env: { ...baseEnv(), ...env, PORT: String(port), NO_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return new Service(child, port);
};

const send = async (port: number, token: string, id: string, body: unknown): Promise<Reply> => {
  const response = await fetch(`http://127.0.0.1:${String(port)}/orders/o-1001/checkout`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'Correlation-Id': id,
    },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  const isJson = response.headers.get('content-type')?.includes('json') === true;
  return {
    status: response.status,
    body: isJson ? (JSON.parse(text) as unknown) : text,
    correlationId: response.headers.get('correlation-id') ?? undefined,
  };
};

/** What both services of a run are given. */
const envOf = (domain: string, stockPort: number): Record<string, string> => ({
  NODE_ENV: 'production',
  SAMPLE_TOPIC_DOMAIN: domain,
  SAMPLE_GROUP_ID: domain,
  STOCK_REMOTE_BASE_URL: `http://127.0.0.1:${String(stockPort)}`,
  // Nobody listens on the default address of the OTLP exporter: the spans are made, not sent.
  OTEL_TRACES_EXPORTER: 'otlp',
  OTEL_METRICS_EXPORTER: 'none',
  OTEL_LOGS_EXPORTER: 'none',
  OTEL_NODE_RESOURCE_DETECTORS: 'env,host',
  OTEL_EXPORTER_OTLP_TIMEOUT: '500',
});

/** What the orders service is given on top: its name for OpenTelemetry and the key of the tokens. */
const ordersEnvOf = (key: string): Record<string, string> => ({
  OTEL_SERVICE_NAME: 'orders-service',
  SECURITY_JWT_SECRET: key,
  JWT_SECRET: key,
});

/**
 * Runs the two services of a row as processes of their own with `NODE_ENV=production`, each
 * started with the options of its start script, and sends the three checkouts to the orders
 * service: one that is placed, one for more bikes than the shop has (a 422 of the stock service)
 * and one for a bike whose shelf is down (a 500 with a cause). It waits until the stock service
 * handled the placed order from Kafka and counted its stock twice, then stops both.
 * @param run - The name of this run, in its topic, its consumer group and its correlation ids.
 */
export const runOf = async (row: Row, run: string): Promise<Run> => {
  const setup = ROWS[row];
  const [stockPort, ordersPort, shelfPort] = [await freePort(), await freePort(), await freePort()];
  const key = randomBytes(48).toString('base64url');
  const env = { ...envOf(domainOf(row, run), stockPort), SHELF_PORT: String(shelfPort) };
  const stock = start(setup, setup.stockEntry, stockPort, {
    ...env,
    OTEL_SERVICE_NAME: 'stock-service',
  });
  const orders = start(setup, setup.ordersEntry, ordersPort, { ...env, ...ordersEnvOf(key) });
  const ids = {
    ok: `nvl-${run}-ok`,
    outOfStock: `nvl-${run}-422`,
    broken: `nvl-${run}-500`,
  };
  try {
    await stock.listening(`${row} stock`);
    await orders.listening(`${row} orders`);
    const token = tokenOf(key);
    const order = { sku: 'bike-7', quantity: 1, email: EMAIL };
    const ok = await send(ordersPort, token, ids.ok, order);
    const outOfStock = await send(ordersPort, token, ids.outOfStock, { ...order, quantity: 9 });
    const broken = await send(ordersPort, token, ids.broken, { ...order, sku: 'bike-broken' });
    await stock.wrote(/taking bikes off the shelf/, EVENT_TIMEOUT_MS);
    await stock.wrote(/stock counted[^]*stock counted/, 10_000);
    await sleep(300);
    await orders.stop();
    await stock.stop();
    return {
      ids,
      replies: { ok, outOfStock, broken },
      orders: orders.split(),
      stock: stock.split(),
    };
  } finally {
    await orders.stop();
    await stock.stop();
  }
};

/**
 * The headers the orders service of a row sends to the stock service for one checkout: the stock
 * service is a server of the suite here, which notes the headers of the request and answers 500.
 */
export const headersOf = async (row: Row, correlationId: string): Promise<IncomingHttpHeaders> => {
  const setup = ROWS[row];
  const seen: IncomingHttpHeaders[] = [];
  const server = createHttpServer((request, response) => {
    seen.push(request.headers);
    response.writeHead(500, { 'Content-Type': 'application/json' }).end('{}');
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  const stockPort = typeof address === 'object' && address !== null ? address.port : 0;
  const ordersPort = await freePort();
  const key = randomBytes(48).toString('base64url');
  const orders = start(setup, setup.ordersEntry, ordersPort, {
    ...envOf(`nvl-logs-headers-${row}`, stockPort),
    ...ordersEnvOf(key),
  });
  try {
    await orders.listening(`${row} orders`);
    await send(ordersPort, tokenOf(key), correlationId, {
      sku: 'bike-7',
      quantity: 1,
      email: EMAIL,
    });
  } finally {
    await orders.stop();
    await new Promise<void>((resolve) => {
      server.close(() => {
        resolve();
      });
    });
  }
  return seen[0] ?? {};
};
