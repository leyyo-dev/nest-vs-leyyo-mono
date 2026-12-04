// Leyyo on its `node:http` server: slow clients against the time limits Leyyo sets, and against
// the ones a developer tightens in `.http(...)`.
import { strict as assert } from 'node:assert';
import { describe, test } from 'vitest';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';
import {
  alarmsOf,
  CATALOG_BYTES,
  get,
  heldWhen,
  sleep,
  SlowClient,
  stateOf,
  type SlowKind,
} from './slow-clients.ts';

const TEST_TIMEOUT_MS = 120_000;
const KINDS: SlowKind[] = [
  'silent',
  'slow-headers',
  'slow-body',
  'idle-keep-alive',
  'buffered-reader',
  'stream-reader',
];
const REQUEST_KINDS: SlowKind[] = ['silent', 'slow-headers', 'slow-body'];
const NODE_408 = 'HTTP/1.1 408 Request Timeout\r\nConnection: close\r\n\r\n';
const STALL =
  /"level":"warn","logger":"leyyo\.http\.ReplyStream","message":"a stream was stopped, its client read nothing","fields":\{"streamWriteStallMs":2000,/;

/** Runs a scenario against an application of its own and stops it afterwards. */
const withApp = async (
  entry: string,
  env: Record<string, string>,
  scenario: (app: ShopApp) => Promise<void>,
): Promise<void> => {
  const app = await apps.start('leyyo', entry, env);
  try {
    await scenario(app);
  } finally {
    await app.stop();
  }
};

describe.concurrent('Leyyo: slow clients', () => {
  test(
    '[nvl-t919] with the defaults of Leyyo (60 s, 300 s, 72 s) every slow client and an idle one is still held after 8 s, and a normal request is answered',
    { timeout: TEST_TIMEOUT_MS },
    () =>
      withApp('main', {}, async (app) => {
        assert.deepEqual((await stateOf(app)).limits, {
          headersTimeout: 60_000,
          requestTimeout: 300_000,
          keepAliveTimeout: 72_000,
          timeout: 0,
          connectionsCheckingInterval: 30_000,
          maxConnections: 0,
        });
        const clients = await Promise.all(KINDS.map((k) => SlowClient.open(app, k)));
        await sleep(8_000);
        assert.deepEqual(
          clients.map((c) => c.isOpen),
          KINDS.map(() => true),
        );
        assert.equal((await stateOf(app)).held, KINDS.length);
        const top = await get(app, '/parts/top');
        assert.equal(top.status, 200);
        assert.equal((top.body as unknown[]).length, 3);
        assert.deepEqual(alarmsOf(app), []);
        clients.forEach((c) => {
          c.leave();
        });
        assert.equal(await heldWhen(app, (held) => held === 0, 10_000), 0);
      }),
  );

  test(
    '[nvl-t920] 300 connections that send their headers slowly are all held, no limit refuses one, and a normal request is answered meanwhile',
    { timeout: TEST_TIMEOUT_MS },
    () =>
      withApp('main', {}, async (app) => {
        const clients = await SlowClient.openMany(app, 'slow-headers', 300);
        await sleep(4_000);
        assert.equal(clients.filter((c) => c.isOpen).length, 300);
        assert.equal((await stateOf(app)).held, 300);
        assert.equal((await get(app, '/parts/top')).status, 200);
        assert.deepEqual(alarmsOf(app), []);
        clients.forEach((c) => {
          c.leave();
        });
        assert.equal(await heldWhen(app, (held) => held === 0, 15_000), 0);
      }),
  );

  test(
    '[nvl-t921] limits of 2 s and 4 s in .http(...) cut slow headers, a slow body and a silent connection with 408 only at the 30 s check of Node.js; the idle connection goes after its 1 s',
    { timeout: TEST_TIMEOUT_MS },
    () =>
      withApp('tight.main', {}, async (app) => {
        assert.deepEqual((await stateOf(app)).limits, {
          headersTimeout: 2_000,
          requestTimeout: 4_000,
          keepAliveTimeout: 1_000,
          timeout: 0,
          connectionsCheckingInterval: 30_000,
          maxConnections: 0,
        });
        const idle = await SlowClient.open(app, 'idle-keep-alive');
        const clients = await Promise.all(REQUEST_KINDS.map((k) => SlowClient.open(app, k)));
        assert.equal(await idle.closed(15_000), true);
        assert.match(idle.head, /^HTTP\/1\.1 200 OK\r\n/);
        for (const client of clients) {
          assert.equal(await client.closed(60_000), true);
          assert.ok((client.closedAfterMs ?? 0) >= 20_000, String(client.closedAfterMs));
          assert.equal(client.head, NODE_408);
        }
        assert.deepEqual(alarmsOf(app), []);
      }),
  );

  test(
    '[nvl-t922] streamWriteStallMs cuts the client that does not read a stream and warns once; the one that does not read a whole answer is held until the socket timeout is set by hand on native',
    { timeout: TEST_TIMEOUT_MS },
    async () => {
      await withApp('tight.main', {}, async (app) => {
        const stream = await SlowClient.open(app, 'stream-reader');
        assert.equal(await heldWhen(app, (held) => held === 0, 20_000), 0);
        assert.equal(alarmsOf(app).length, 1);
        assert.match(alarmsOf(app)[0] ?? '', STALL);
        const buffered = await SlowClient.open(app, 'buffered-reader');
        await sleep(10_000);
        assert.equal((await stateOf(app)).held, 1);
        assert.equal(alarmsOf(app).length, 1);
        assert.ok((await stream.takeRest()) < CATALOG_BYTES);
        buffered.leave();
      });
      await withApp('tight.main', { SHOP_SOCKET_IDLE: 'on' }, async (app) => {
        assert.equal((await stateOf(app)).limits.timeout, 3_000);
        const buffered = await SlowClient.open(app, 'buffered-reader');
        assert.equal(await heldWhen(app, (held) => held === 1, 5_000), 1);
        assert.equal(await heldWhen(app, (held) => held === 0, 40_000), 0);
        assert.ok((await buffered.takeRest()) < CATALOG_BYTES);
        assert.equal((await get(app, '/parts/top')).status, 200);
        assert.deepEqual(alarmsOf(app), []);
      });
    },
  );

  test(
    '[nvl-t923] the same limits act within seconds once the check interval of Node.js is 1 s, a property set by hand on native: .http(...) has no option for it',
    { timeout: TEST_TIMEOUT_MS },
    () =>
      withApp('tight.main', { SHOP_FAST_CHECK: 'on' }, async (app) => {
        assert.equal((await stateOf(app)).limits.connectionsCheckingInterval, 1_000);
        const clients = await Promise.all(REQUEST_KINDS.map((k) => SlowClient.open(app, k)));
        for (const client of clients) {
          assert.equal(await client.closed(20_000), true);
          assert.equal(client.head, NODE_408);
        }
        assert.equal((await get(app, '/parts/top')).status, 200);
      }),
  );
});
