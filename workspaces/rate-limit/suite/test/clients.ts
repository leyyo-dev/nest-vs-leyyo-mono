// The four clients of the scenarios: plain `fetch` for HTTP and GraphQL, the `ws` library for
// WebSocket, `@grpc/grpc-js` with the `.proto` of the side for gRPC.
import { connect, createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { credentials, loadPackageDefinition, Metadata, type ServiceError } from '@grpc/grpc-js';
import { loadSync } from '@grpc/proto-loader';
import { WebSocket } from 'ws';
import type { Framework, ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

type Json = Record<string, unknown>;

/** What a call answered, on any transport. */
export interface Answer {
  /** Whether the call got the stock: no error status, no GraphQL error, no error frame. */
  readonly isOk: boolean;
  /** The HTTP status, or the gRPC status code; `undefined` on WebSocket. */
  readonly status: number | undefined;
  /** The body, the frame or the message; for a failed gRPC call its `details` text. */
  readonly body: unknown;
  /** The headers of the answer, or the metadata (initial and trailing) of the gRPC call. */
  readonly headers: Readonly<Record<string, string>>;
  /** The reason phrase of the HTTP status line, over HTTP only. */
  readonly reason?: string;
}

/** An application with its gRPC port. */
export interface StockApp {
  readonly app: ShopApp;
  readonly framework: Framework;
  readonly grpcPort: number;
}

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

/** How long a started application has to open its gRPC port. */
const GRPC_OPEN_MS = 15_000;

/**
 * Waits until the gRPC port takes a TCP connection. The start of an application waits for its
 * HTTP port only, and the gRPC server listens a moment later; on a loaded machine the first
 * calls met a closed port. A bare connection reaches no handler, so it spends no budget.
 */
const waitForPort = async (port: number): Promise<void> => {
  const until = Date.now() + GRPC_OPEN_MS;
  for (;;) {
    const isOpen = await new Promise<boolean>((resolve) => {
      const socket = connect(port, '127.0.0.1');
      socket.once('connect', () => {
        socket.destroy();
        resolve(true);
      });
      socket.once('error', () => {
        socket.destroy();
        resolve(false);
      });
    });
    if (isOpen) return;
    if (Date.now() > until) {
      throw new Error(`the gRPC port ${String(port)} did not open in ${String(GRPC_OPEN_MS)} ms`);
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
};

/** Starts an entry point of a side with a free gRPC port of its own, and waits for that port. */
const startStock = async (
  framework: Framework,
  entry = 'main',
  env: Readonly<Record<string, string>> = {},
): Promise<StockApp> => {
  const grpcPort = await freePort();
  const app = await apps.start(framework, entry, {
    ...env,
    PRJ_GRPC_PORT: String(grpcPort),
    GRPC_PORT: String(grpcPort),
  });
  await waitForPort(grpcPort);
  return { app, framework, grpcPort };
};

const BIKE = 'bike-000001';

/** The headers of a `fetch` answer that tell about the limit, lower case. */
const limitHeaders = (response: Response): Record<string, string> => {
  const found: Record<string, string> = {};
  response.headers.forEach((value, name) => {
    if (/^(retry-after|ratelimit|x-ratelimit)/.test(name)) {
      found[name] = value;
    }
  });
  return found;
};

/** `GET /stock/:bikeId`. */
export const httpCall = async (
  stock: StockApp,
  headers: Readonly<Record<string, string>> = {},
): Promise<Answer> => {
  const response = await fetch(`${stock.app.url}/stock/${BIKE}`, { headers });
  return {
    isOk: response.status === 200,
    status: response.status,
    body: await response.json(),
    headers: limitHeaders(response),
    reason: response.statusText,
  };
};

/** `{ stock(bikeId) { bikeId isInStock } }` at `/graphql`. */
export const graphqlCall = async (
  stock: StockApp,
  headers: Readonly<Record<string, string>> = {},
): Promise<Answer> => {
  const response = await fetch(`${stock.app.url}/graphql`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: `{ stock(bikeId: "${BIKE}") { bikeId isInStock } }` }),
  });
  const body = (await response.json()) as Json;
  return {
    isOk: response.status === 200 && body['errors'] === undefined,
    status: response.status,
    body,
    headers: limitHeaders(response),
  };
};

/** A WebSocket connection that asks for the stock, one message at a time. */
export class StockSocket {
  readonly frames: Json[] = [];
  readonly opened: Promise<void>;
  private readonly _socket: WebSocket;
  private readonly _stock: StockApp;
  private _next = 0;

  constructor(stock: StockApp, headers: Readonly<Record<string, string>> = {}) {
    this._stock = stock;
    this._socket = new WebSocket(`${stock.app.url.replace('http', 'ws')}/ws`, { headers });
    this._socket.on('message', (data: Buffer) => {
      this.frames.push(JSON.parse(data.toString('utf8')) as Json);
    });
    this.opened = new Promise((resolve, reject) => {
      this._socket.once('open', () => {
        resolve();
      });
      this._socket.once('error', reject);
    });
  }

  /** Whether the connection is still open. */
  get isOpen(): boolean {
    return this._socket.readyState === WebSocket.OPEN;
  }

  /**
   * Sends `stock.read` in the frame of the side and waits for the next frame, at most
   * `timeoutMs`; a body of `undefined` when nothing came.
   */
  async call(timeoutMs = 2_000): Promise<Answer> {
    await this.opened;
    const seen = this.frames.length;
    const id = String(++this._next);
    const data = { bikeId: BIKE };
    this._socket.send(
      JSON.stringify(
        this._stock.framework === 'leyyo'
          ? { type: 'stock.read', id, data }
          : { event: 'stock.read', data },
      ),
    );
    const deadline = Date.now() + timeoutMs;
    while (this.frames.length === seen && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    const frame = this.frames[seen];
    return {
      isOk: (frame?.['type'] ?? frame?.['event']) === 'stock.read',
      status: undefined,
      body: frame,
      headers: {},
    };
  }

  /** Closes the connection. */
  close(): void {
    this._socket.close();
  }
}

/** The generated client constructor of `velo.shop.v1.StockService`. */
type StockClient = new (
  address: string,
  creds: ReturnType<typeof credentials.createInsecure>,
) => {
  readStock(
    request: { bikeId: string },
    metadata: Metadata,
    callback: (error: ServiceError | null, reply: Json | undefined) => void,
  ): {
    on(
      event: 'metadata' | 'status',
      listener: (value: { metadata?: Metadata } | Metadata) => void,
    ): void;
  };
  close(): void;
};

/** The `.proto` of a side: Leyyo's generated one, Nest's hand-written one. */
const PROTO: Readonly<Record<Framework, string>> = {
  leyyo: fileURLToPath(
    new URL('../../leyyo/proto/velo/shop/v1/stock_service.proto', import.meta.url),
  ),
  nest: fileURLToPath(new URL('../../nest/src/proto/stock.proto', import.meta.url)),
};

const flat = (metadata: Metadata): Record<string, string> =>
  Object.fromEntries(
    Object.entries(metadata.getMap()).map(([name, value]) => [name, value.toString()]),
  );

/** `velo.shop.v1.StockService/ReadStock` on the gRPC port, over a connection of its own. */
export const grpcCall = (
  stock: StockApp,
  headers: Readonly<Record<string, string>> = {},
): Promise<Answer> => {
  const loaded = loadPackageDefinition(loadSync(PROTO[stock.framework]));
  const velo = loaded['velo'] as unknown as { shop: { v1: { StockService: StockClient } } };
  const client = new velo.shop.v1.StockService(
    `127.0.0.1:${String(stock.grpcPort)}`,
    credentials.createInsecure(),
  );
  const metadata = new Metadata();
  for (const [name, value] of Object.entries(headers)) {
    metadata.set(name, value);
  }
  return new Promise((resolve) => {
    const seen: Record<string, string> = {};
    const call = client.readStock({ bikeId: BIKE }, metadata, (error, reply) => {
      client.close();
      if (error === null) {
        resolve({ isOk: true, status: 0, body: reply, headers: seen });
        return;
      }
      resolve({
        isOk: false,
        status: error.code,
        body: error.details,
        headers: { ...seen, ...flat(error.metadata) },
      });
    });
    call.on('metadata', (initial) => {
      Object.assign(seen, flat(initial as Metadata));
    });
  });
};

/** The answers of `count` calls, one after the other. */
export const times = async (count: number, call: () => Promise<Answer>): Promise<Answer[]> => {
  const answers: Answer[] = [];
  for (let index = 0; index < count; index++) {
    answers.push(await call());
  }
  return answers;
};

/** The item at `index`, which the scenario expects to be there. */
export const nth = <T>(answers: readonly T[], index: number): T => {
  const answer = answers[index];
  if (answer === undefined) {
    throw new RangeError(`no answer ${String(index)} of ${String(answers.length)}`);
  }
  return answer;
};

/** Which of the answers got the stock, in order. */
export const passed = (answers: readonly Answer[]): boolean[] => answers.map((a) => a.isOk);

/** Starts the given entry points, runs the scenario and stops them, also when it fails. */
export const withStocks = async (
  starts: readonly (readonly [Framework, string?, Readonly<Record<string, string>>?])[],
  scenario: (...stocks: StockApp[]) => Promise<void>,
): Promise<void> => {
  const stocks = await Promise.all(starts.map(([f, entry, env]) => startStock(f, entry, env)));
  try {
    await scenario(...stocks);
  } finally {
    await Promise.all(stocks.map((s) => s.app.stop()));
  }
};

export const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
