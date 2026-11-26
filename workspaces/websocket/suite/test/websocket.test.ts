// A21, WebSocket authentication on connect (nest#882, open since 2018): guards of a NestJS gateway
// run for its messages, not for the connection, so a client without a token stays connected and
// receives what the gateway broadcasts. Leyyo's documented way: the client authenticates with the
// `auth` message, and a server with `isAuthRequired` sends it nothing before and closes it when
// it does not authenticate in time.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { WebSocket } from 'ws';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

type Json = Record<string, unknown>;

const SETUP_TIMEOUT_MS = 60_000;
const TEST_TIMEOUT_MS = 30_000;

/** A WebSocket client that keeps every message it receives and how it was closed. */
class NewsClient {
  readonly messages: Json[] = [];
  readonly opened: Promise<void>;
  readonly closed: Promise<{ readonly code: number; readonly reason: string }>;
  private readonly _socket: WebSocket;

  constructor(url: string, headers: Readonly<Record<string, string>> = {}) {
    this._socket = new WebSocket(url, { headers });
    this._socket.on('message', (data: Buffer) => {
      this.messages.push(JSON.parse(data.toString('utf8')) as Json);
    });
    this.opened = new Promise((resolve, reject) => {
      this._socket.once('open', () => {
        resolve();
      });
      this._socket.once('error', reject);
    });
    this.closed = new Promise((resolve) => {
      this._socket.once('close', (code: number, reason: Buffer) => {
        resolve({ code, reason: reason.toString('utf8') });
      });
    });
  }

  /** Whether the connection is still open. */
  get isOpen(): boolean {
    return this._socket.readyState === WebSocket.OPEN;
  }

  /** Sends a frame as JSON. */
  send(frame: Json): void {
    this._socket.send(JSON.stringify(frame));
  }

  /** Waits until a message matches, at most `timeoutMs`. */
  async received(isIt: (message: Json) => boolean, timeoutMs = 2_000): Promise<Json | undefined> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const found = this.messages.find(isIt);
      if (found !== undefined) {
        return found;
      }
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    return undefined;
  }

  /** Closes the connection if it is open. */
  close(): void {
    this._socket.close();
  }
}

let leyyo: ShopApp;
let nest: ShopApp;
const clients: NewsClient[] = [];

/** A client of an application, closed after the suite. */
const clientOf = (app: ShopApp, headers?: Readonly<Record<string, string>>): NewsClient => {
  const client = new NewsClient(`${app.url.replace('http', 'ws')}/ws`, headers);
  clients.push(client);
  return client;
};

const isNews = (m: Json): boolean => m['type'] === 'news' || m['event'] === 'news';

beforeAll(async () => {
  [leyyo, nest] = await Promise.all([apps.start('leyyo'), apps.start('nest')]);
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  for (const client of clients) {
    client.close();
  }
  await Promise.all([leyyo.stop(), nest.stop()]);
});

describe('websocket', () => {
  test(
    '[samples-t14] A21 a client without a token: Nest keeps it and sends it the news, Leyyo sends it nothing and closes it with 1008',
    async () => {
      // Nest: the token travels in the upgrade request; the gateway keeps it for the guard.
      const nestAnonymous = clientOf(nest);
      const nestSigned = clientOf(nest, { authorization: 'Bearer customer-token' });
      // Leyyo: the token travels in the `auth` message, the documented way.
      const leyyoAnonymous = clientOf(leyyo);
      const leyyoSigned = clientOf(leyyo);
      await Promise.all(clients.map((c) => c.opened));
      leyyoSigned.send({ type: 'auth', id: '1', data: { authorization: 'Bearer customer-token' } });
      assert.deepEqual(await leyyoSigned.received((m) => m['replyTo'] === '1'), {
        type: 'auth',
        replyTo: '1',
        data: true,
      });

      // A guarded message: the guard runs, and turns the HttpException of the documentation's
      // guard into "Internal server error" on WebSocket (a WsException is expected there).
      nestAnonymous.send({ event: 'orders.watch', data: {} });
      nestSigned.send({ event: 'orders.watch', data: {} });
      const refused = await nestAnonymous.received((m) => m['event'] === 'exception');
      assert.equal((refused?.['data'] as Json | undefined)?.['message'], 'Internal server error');
      assert.deepEqual(await nestSigned.received((m) => m['event'] === 'orders.watch'), {
        event: 'orders.watch',
        data: true,
      });

      // The broadcast, while the clients without a token are still within Leyyo's 1 s to sign in.
      const sent = await Promise.all(
        [leyyo, nest].map((app) =>
          app.send({ method: 'POST', path: '/news', body: { text: 'Spring service week' } }),
        ),
      );
      assert.deepEqual(
        sent.map((r) => r.status),
        [204, 201],
      );
      assert.ok((await nestSigned.received(isNews)) !== undefined);
      assert.deepEqual(await nestAnonymous.received(isNews), {
        event: 'news',
        data: { text: 'Spring service week' },
      });
      assert.ok((await leyyoSigned.received(isNews)) !== undefined);

      // Leyyo: nothing reached the client without a token, and it is closed when its time is up.
      assert.deepEqual(await leyyoAnonymous.closed, {
        code: 1008,
        reason: 'authentication timeout',
      });
      assert.deepEqual(leyyoAnonymous.messages, []);
      assert.equal(leyyoSigned.isOpen, true);
      // Nest: the client without a token is still connected.
      assert.equal(nestAnonymous.isOpen, true);
    },
    TEST_TIMEOUT_MS,
  );
});
