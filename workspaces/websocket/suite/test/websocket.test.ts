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

  /** Drops the connection without a close frame, as a client that lost its network. */
  terminate(): void {
    this._socket.terminate();
  }
}

let leyyo: ShopApp;
let nest: ShopApp;
const clients: NewsClient[] = [];

/** A client of an application, closed after the suite. */
const clientOf = (
  app: ShopApp,
  headers?: Readonly<Record<string, string>>,
  path = '/ws',
): NewsClient => {
  const client = new NewsClient(`${app.url.replace('http', 'ws')}${path}`, headers);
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

  test(
    '[nvl-t1096] A21 NestJS as documented, `verifyClient` in the gateway options: the upgrade of a client without a token is answered 401 and it never connects; the client with the token gets the news',
    async () => {
      // A client without a token: `ws` refuses its upgrade request, so no socket is opened.
      const refused = new WebSocket(`${nest.url.replace('http', 'ws')}/ws-verified`);
      const status = await new Promise<number | undefined>((resolve) => {
        refused.once('unexpected-response', (_request, response) => {
          resolve(response.statusCode);
          response.resume();
        });
        refused.once('open', () => {
          resolve(undefined);
        });
      });
      assert.equal(status, 401);
      // Ending a socket that never opened reports an error of its own; it is not the finding.
      refused.on('error', () => undefined);
      refused.terminate();

      const signed = clientOf(nest, { authorization: 'Bearer customer-token' }, '/ws-verified');
      await signed.opened;
      const sent = await nest.send({
        method: 'POST',
        path: '/news',
        body: { text: 'Cargo bikes' },
      });
      assert.equal(sent.status, 201);
      assert.deepEqual(await signed.received(isNews), {
        event: 'news',
        data: { text: 'Cargo bikes' },
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t997] NestJS, an Observable returned from the handler (the documented asynchronous response) of an order source: 20 clients add one listener each and get every order; once 10 close and 10 drop without a close frame, the source is back to the listeners it had, the gateway holds none of them, and an order after it is answered with no line in the log',
    async () => {
      const round = await feedRound(nest, 1, (c) => {
        c.send({ event: 'orders.feed', data: {} });
      });
      assert.deepEqual(round, feedExpected(round.perClient));
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t998] Leyyo, a room the clients join (the documented way, one listener of the process hands each order to the room): 20 clients add no listener and get every order; once 10 close and 10 drop without a close frame, the source keeps its one listener, the server holds none of them, and an order after it is answered with no line in the log',
    async () => {
      const round = await feedRound(leyyo, 0, async (c, index) => {
        c.send({
          type: 'auth',
          id: `a${String(index)}`,
          data: { authorization: 'Bearer customer-token' },
        });
        // The feed is asked once the server answered the `auth` message: a message sent before
        // that answer is refused with 401 (finding in the README).
        await c.received((m) => m['replyTo'] === `a${String(index)}`);
        c.send({ type: 'orders.feed', id: `f${String(index)}` });
      });
      assert.deepEqual(round, feedExpected(round.perClient));
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t999] Leyyo: a message sent right behind the `auth` message, before its answer, waits for it and is answered as signed in (since @leyyo/websocket 2.0.53; before, it was refused with 401 `UnauthenticatedConnectionError`); NestJS has no such step: the token travels in the upgrade request',
    async () => {
      const client = clientOf(leyyo);
      await client.opened;
      client.send({ type: 'auth', id: 'a', data: { authorization: 'Bearer customer-token' } });
      client.send({ type: 'orders.feed', id: 'f' });
      const feed = await client.received((m) => m['replyTo'] === 'f');
      const signed = await client.received((m) => m['replyTo'] === 'a');
      assert.equal(feed?.['type'], 'orders.feed');
      assert.deepEqual(signed, { type: 'auth', replyTo: 'a', data: true });
    },
    TEST_TIMEOUT_MS,
  );
});

/** A round that leaves nothing behind: `perClient` listeners while watching, none after. */
const feedExpected = (perClient: number): FeedRound => ({
  watching: { listeners: 20 * perClient, connections: 20 },
  perClient,
  ordersReceived: 20,
  left: { listeners: 0, connections: 0 },
  isAfterAnswered: true,
  lines: [],
});

interface FeedProbe {
  readonly listeners: number;
  readonly connections: number;
}

const probeOf = async (app: ShopApp): Promise<FeedProbe> =>
  (await app.send({ method: 'GET', path: '/probe/feed' })).body as FeedProbe;

/** Polls the probe until it matches, at most 5 s; the last reading otherwise. */
const probeUntil = async (app: ShopApp, isIt: (p: FeedProbe) => boolean): Promise<FeedProbe> => {
  const deadline = Date.now() + 5_000;
  let probe = await probeOf(app);
  while (!isIt(probe) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    probe = await probeOf(app);
  }
  return probe;
};

const isOrder = (m: Json): boolean => m['type'] === 'order' || m['event'] === 'order';

/**
 * 20 clients ask for the feed, an order reaches each, 10 close and 10 drop; then the source and
 * the server are read again and one more order is sent. `perClient` is the listeners one client
 * adds to the source while it watches.
 */
const feedRound = async (
  app: ShopApp,
  perClient: number,
  subscribe: (client: NewsClient, index: number) => Promise<void> | void,
): Promise<FeedRound> => {
  const before = await probeOf(app);
  const headers = app === nest ? { authorization: 'Bearer customer-token' } : undefined;
  const watchers = Array.from({ length: 20 }, () => clientOf(app, headers));
  await Promise.all(watchers.map((c) => c.opened));
  await Promise.all(watchers.map(async (c, index) => subscribe(c, index)));
  const watching = await probeUntil(
    app,
    (p) =>
      p.listeners === before.listeners + 20 * perClient &&
      p.connections === before.connections + 20,
  );
  const sent = await app.send({ method: 'POST', path: '/orders', body: { text: 'city-e x1' } });
  const orders = await Promise.all(watchers.map((c) => c.received(isOrder)));
  const logBefore = app.output.length;
  watchers.forEach((c, index) => {
    if (index < 10) {
      c.close();
    } else {
      c.terminate();
    }
  });
  const left = await probeUntil(app, (p) => p.connections === before.connections);
  const after = await app.send({ method: 'POST', path: '/orders', body: { text: 'city-e x2' } });
  await new Promise((resolve) => setTimeout(resolve, 200));
  return {
    watching: {
      listeners: watching.listeners - before.listeners,
      connections: watching.connections - before.connections,
    },
    perClient,
    ordersReceived: orders.filter((o) => JSON.stringify(o?.['data']) === '{"text":"city-e x1"}')
      .length,
    left: {
      listeners: left.listeners - before.listeners,
      connections: left.connections - before.connections,
    },
    isAfterAnswered: after.status === sent.status && after.status < 300,
    lines: app.output
      .slice(logBefore)
      .split('\n')
      .filter((l) => /error|warn/i.test(l)),
  };
};

/** What a round saw, relative to the probe before it. */
interface FeedRound {
  readonly watching: FeedProbe;
  readonly perClient: number;
  readonly ordersReceived: number;
  readonly left: FeedProbe;
  readonly isAfterAnswered: boolean;
  readonly lines: readonly string[];
}
