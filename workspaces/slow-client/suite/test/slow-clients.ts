// What the scenarios of the topic share: clients that are slow on purpose, written on plain
// sockets so every byte is sent when the scenario says, and the state of the server they hold.
// Every connection goes to 127.0.0.1, to an application the suite started itself.
import { request } from 'node:http';
import { createConnection, type Socket } from 'node:net';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';

/**
 * How a client is slow:
 * - `silent`: connects and sends nothing
 * - `slow-headers`: a request line, then one header line every half second, never the end
 * - `slow-body`: the headers of a `POST /orders` of 4000 bytes, then one byte every half second
 * - `idle-keep-alive`: one whole `GET /parts/top`, its answer read, then nothing
 * - `buffered-reader`: `GET /parts`, the catalog in one answer of 11 MB, of which it reads nothing
 * - `stream-reader`: `GET /parts/feed`, the catalog as a stream, of which it reads nothing
 */
export type SlowKind =
  'silent' | 'slow-headers' | 'slow-body' | 'idle-keep-alive' | 'buffered-reader' | 'stream-reader';

/** The bytes of the whole catalog as one JSON answer, without the head of the answer. */
export const CATALOG_BYTES = 11_183_291;

const DRIP_MS = 500;
const HEAD_CHARS = 600;
const WAVE_SIZE = 50;
const WAVE_ACCEPT_MS = 10_000;
const HOST = 'Host: velo.test\r\n';
const ORDER_START = '{"sku":"VELO-000001","quantity":2,"note":"';

export const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** What the `node:http` server of an application is set to and holds (`GET /probe/server`). */
interface ServerState {
  readonly headersTimeout: number;
  readonly requestTimeout: number;
  readonly keepAliveTimeout: number;
  readonly timeout: number;
  readonly connectionsCheckingInterval: number;
  readonly maxConnections: number;
  /** The connections open now, the one of this very request among them. */
  readonly connections: number;
}

/** The time limits of a server, the part of its state that does not change. */
export type ServerLimits = Omit<ServerState, 'connections'>;

/** What a normal client got. */
export interface Answer {
  readonly status: number;
  readonly body: unknown;
}

/** A normal request on a connection of its own, closed with the answer. */
export const get = (app: ShopApp, path: string): Promise<Answer> =>
  new Promise((resolve, reject) => {
    const call = request(
      `${app.url}${path}`,
      { agent: false, headers: { Connection: 'close' } },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          resolve({ status: res.statusCode ?? 0, body: JSON.parse(text) as unknown });
        });
      },
    );
    call.on('error', reject);
    call.end();
  });

/** The state of the server; `held` is its connections without the one that asked. */
export const stateOf = async (app: ShopApp): Promise<{ limits: ServerLimits; held: number }> => {
  const { body } = await get(app, '/probe/server');
  const state = body as ServerState;
  return {
    limits: {
      headersTimeout: state.headersTimeout,
      requestTimeout: state.requestTimeout,
      keepAliveTimeout: state.keepAliveTimeout,
      timeout: state.timeout,
      connectionsCheckingInterval: state.connectionsCheckingInterval,
      maxConnections: state.maxConnections,
    },
    held: state.connections - 1,
  };
};

/** Asks the server how many connections it holds until the number is the wanted one or the time is up. */
export const heldWhen = async (
  app: ShopApp,
  isDone: (held: number) => boolean,
  timeoutMs: number,
): Promise<number> => {
  const deadline = Date.now() + timeoutMs;
  let { held } = await stateOf(app);
  while (!isDone(held) && Date.now() < deadline) {
    await sleep(250);
    ({ held } = await stateOf(app));
  }
  return held;
};

/** The lines an application logged at `warn` or above: Leyyo's JSON lines, the text lines of NestJS. */
export const alarmsOf = (app: ShopApp): string[] =>
  app.output
    .split('\n')
    .filter((line) => /"level":"(warn|error|fatal)"|\b(WARN|ERROR|FATAL)\b/.test(line));

/** One connection of a client that is slow in one way. */
export class SlowClient {
  private _head = '';
  private _receivedBytes = 0;
  private _closedAfterMs: number | undefined;
  private _timer: NodeJS.Timeout | undefined;
  private readonly _openedAt = Date.now();

  private constructor(
    private readonly _socket: Socket,
    private readonly _kind: SlowKind,
    /** The `Correlation-Id` header line the client sends with its request, or nothing. */
    private readonly _idLine: string,
  ) {
    _socket.on('data', (chunk: Buffer) => {
      this._receivedBytes += chunk.length;
      if (this._head.length < HEAD_CHARS) {
        this._head += chunk.toString('latin1').slice(0, HEAD_CHARS - this._head.length);
      }
    });
    _socket.on('error', () => {
      // A connection the server cut ends with a reset; the close that follows is what counts.
    });
    _socket.on('close', () => {
      clearInterval(this._timer);
      this._closedAfterMs = Date.now() - this._openedAt;
    });
  }

  /**
   * Connects to the application and starts being slow; resolves once the first bytes are sent.
   * With `correlationId` the request carries it as its `Correlation-Id` header.
   */
  static open(app: ShopApp, kind: SlowKind, correlationId?: string): Promise<SlowClient> {
    return new Promise((resolve, reject) => {
      const socket = createConnection({ port: Number(new URL(app.url).port), host: '127.0.0.1' });
      socket.once('error', reject);
      socket.once('connect', () => {
        socket.off('error', reject);
        const client = new SlowClient(
          socket,
          kind,
          correlationId === undefined ? '' : `Correlation-Id: ${correlationId}\r\n`,
        );
        client._start();
        resolve(client);
      });
    });
  }

  /**
   * Opens many connections of one kind in waves that fit the listen queue. A client sees its
   * connection made as soon as the kernel queued it, before the application accepted it, and a
   * queue that is full (128 on macOS) resets it: a reset of the kernel, not a refusal of the
   * server. So the next wave starts only once the server counts every connection opened so far.
   */
  static async openMany(app: ShopApp, kind: SlowKind, count: number): Promise<SlowClient[]> {
    const clients: SlowClient[] = [];
    const { held: heldBefore } = await stateOf(app);
    while (clients.length < count) {
      const wave = Math.min(WAVE_SIZE, count - clients.length);
      clients.push(
        ...(await Promise.all(Array.from({ length: wave }, () => SlowClient.open(app, kind)))),
      );
      if (clients.length < count) {
        const wanted = heldBefore + clients.length;
        await heldWhen(app, (held) => held >= wanted, WAVE_ACCEPT_MS);
      }
    }
    return clients;
  }

  /** Whether the connection is open as the client sees it; a client that reads nothing sees no close. */
  get isOpen(): boolean {
    return this._closedAfterMs === undefined;
  }

  /** How long the connection was open when the client saw it close, in milliseconds. */
  get closedAfterMs(): number | undefined {
    return this._closedAfterMs;
  }

  /** The start of what the server sent. */
  get head(): string {
    return this._head;
  }

  /** Waits until the client sees the connection closed, at most `timeoutMs`; whether it did. */
  async closed(timeoutMs: number): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    while (this.isOpen && Date.now() < deadline) {
      await sleep(100);
    }
    return !this.isOpen;
  }

  /** A reader starts to read after all; the bytes it got, head included, once nothing more comes. */
  async takeRest(): Promise<number> {
    this._socket.resume();
    let before = -1;
    while (this.isOpen && before !== this._receivedBytes) {
      before = this._receivedBytes;
      await sleep(1_000);
    }
    return this._receivedBytes;
  }

  /** The client goes away. */
  leave(): void {
    clearInterval(this._timer);
    this._socket.destroy();
  }

  private _start(): void {
    const socket = this._socket;
    const host = `${HOST}${this._idLine}`;
    let sent = 0;
    switch (this._kind) {
      case 'silent':
        break;
      case 'slow-headers':
        socket.write(`GET /parts/top HTTP/1.1\r\n${host}`);
        this._timer = setInterval(() => {
          sent += 1;
          socket.write(`X-Slow-${String(sent)}: 1\r\n`);
        }, DRIP_MS);
        break;
      case 'slow-body':
        socket.write(
          `POST /orders HTTP/1.1\r\n${host}Content-Type: application/json\r\nContent-Length: 4000\r\n\r\n${ORDER_START}`,
        );
        this._timer = setInterval(() => {
          socket.write('a');
        }, DRIP_MS);
        break;
      case 'idle-keep-alive':
        socket.write(`GET /parts/top HTTP/1.1\r\n${host}\r\n`);
        break;
      case 'buffered-reader':
        socket.pause();
        socket.write(`GET /parts HTTP/1.1\r\n${host}\r\n`);
        break;
      case 'stream-reader':
        socket.pause();
        socket.write(`GET /parts/feed HTTP/1.1\r\n${host}\r\n`);
        break;
    }
  }
}
