// The scenarios of the NestJS application, the same for its two adapters: slow clients against
// the time limits the adapter leaves or sets, and against the ones a developer tightens.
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
  type ServerLimits,
  type SlowKind,
} from './slow-clients.ts';

/** One adapter of NestJS as the scenarios see it. */
export interface NestAdapter {
  /** The name in the titles of the tests. */
  readonly name: string;
  /** The entries of the application: the adapter as documented, and with tightened limits. */
  readonly entry: string;
  readonly tightEntry: string;
  /** The five test ids, in the order of the scenarios. */
  readonly ids: readonly [number, number, number, number, number];
  /** What the server is set to when the developer names nothing. */
  readonly limits: ServerLimits;
  /** Whether the idle connection is gone within 20 s by default (Node's 5 s). */
  readonly isIdleCutEarly: boolean;
  /** How the tight entry sets its limits, for the titles. */
  readonly tightBy: string;
  readonly fastCheckBy: string;
  /** The whole answer to a request past its time limit. */
  readonly timeoutAnswer: string;
}

const TEST_TIMEOUT_MS = 120_000;
const HELD_KINDS: SlowKind[] = [
  'silent',
  'slow-headers',
  'slow-body',
  'buffered-reader',
  'stream-reader',
];
const REQUEST_KINDS: SlowKind[] = ['silent', 'slow-headers', 'slow-body'];

/** Runs a scenario against an application of its own and stops it afterwards. */
const withApp = async (
  entry: string,
  env: Record<string, string>,
  scenario: (app: ShopApp) => Promise<void>,
): Promise<void> => {
  const app = await apps.start('nest', entry, env);
  try {
    await scenario(app);
  } finally {
    await app.stop();
  }
};

/** The five scenarios of one adapter. */
export const describeNest = (adapter: NestAdapter): void => {
  const id = (index: 0 | 1 | 2 | 3 | 4): string => `[nvl-t${String(adapter.ids[index])}]`;
  const seconds = (ms: number): string => `${String(ms / 1_000)} s`;
  const { limits } = adapter;
  const defaults = `${seconds(limits.headersTimeout)}, ${limits.requestTimeout === 0 ? 'no request limit' : seconds(limits.requestTimeout)}, ${seconds(limits.keepAliveTimeout)}`;

  describe.concurrent(`NestJS on ${adapter.name}: slow clients`, () => {
    test(
      `${id(0)} with the defaults (${defaults}) every slow client is still held after 8 s, the idle one ${adapter.isIdleCutEarly ? 'is closed by then' : 'too'}, and a normal request is answered`,
      { timeout: TEST_TIMEOUT_MS },
      () =>
        withApp(adapter.entry, {}, async (app) => {
          assert.deepEqual((await stateOf(app)).limits, limits);
          const idle = await SlowClient.open(app, 'idle-keep-alive');
          const clients = await Promise.all(HELD_KINDS.map((k) => SlowClient.open(app, k)));
          await sleep(8_000);
          if (adapter.isIdleCutEarly) {
            assert.equal(await idle.closed(12_000), true);
          }
          assert.equal(idle.isOpen, !adapter.isIdleCutEarly);
          assert.deepEqual(
            clients.map((c) => c.isOpen),
            HELD_KINDS.map(() => true),
          );
          assert.equal(
            (await stateOf(app)).held,
            HELD_KINDS.length + (adapter.isIdleCutEarly ? 0 : 1),
          );
          const top = await get(app, '/parts/top');
          assert.equal(top.status, 200);
          assert.equal((top.body as unknown[]).length, 3);
          assert.deepEqual(alarmsOf(app), []);
          [idle, ...clients].forEach((c) => {
            c.leave();
          });
          assert.equal(await heldWhen(app, (held) => held === 0, 10_000), 0);
        }),
    );

    test(
      `${id(1)} 300 connections that send their headers slowly are all held, no limit refuses one, and a normal request is answered meanwhile`,
      { timeout: TEST_TIMEOUT_MS },
      () =>
        withApp(adapter.entry, {}, async (app) => {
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
      `${id(2)} limits of 2 s and 4 s set ${adapter.tightBy} cut slow headers, a slow body and a silent connection with 408 only at the 30 s check of Node.js; the idle connection goes after its 1 s`,
      { timeout: TEST_TIMEOUT_MS },
      () =>
        withApp(adapter.tightEntry, {}, async (app) => {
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
            assert.equal(client.head, adapter.timeoutAnswer);
          }
          assert.deepEqual(alarmsOf(app), []);
        }),
    );

    test(
      `${id(3)} a client that reads nothing of a stream or of a whole answer is held, no limit of the three reaches it, until the socket timeout is set`,
      { timeout: TEST_TIMEOUT_MS },
      async () => {
        await withApp(adapter.tightEntry, {}, async (app) => {
          const readers = await Promise.all([
            SlowClient.open(app, 'stream-reader'),
            SlowClient.open(app, 'buffered-reader'),
          ]);
          await sleep(12_000);
          assert.equal((await stateOf(app)).held, 2);
          assert.deepEqual(alarmsOf(app), []);
          readers.forEach((c) => {
            c.leave();
          });
        });
        await withApp(adapter.tightEntry, { SHOP_SOCKET_IDLE: 'on' }, async (app) => {
          assert.equal((await stateOf(app)).limits.timeout, 3_000);
          const readers = await Promise.all([
            SlowClient.open(app, 'stream-reader'),
            SlowClient.open(app, 'buffered-reader'),
          ]);
          assert.equal(await heldWhen(app, (held) => held === 2, 5_000), 2);
          assert.equal(await heldWhen(app, (held) => held === 0, 40_000), 0);
          for (const reader of readers) {
            assert.ok((await reader.takeRest()) < CATALOG_BYTES);
          }
          assert.equal((await get(app, '/parts/top')).status, 200);
          assert.deepEqual(alarmsOf(app), []);
        });
      },
    );

    test(
      `${id(4)} the same limits act within seconds once the check interval of Node.js is 1 s, set ${adapter.fastCheckBy}`,
      { timeout: TEST_TIMEOUT_MS },
      () =>
        withApp(adapter.tightEntry, { SHOP_FAST_CHECK: 'on' }, async (app) => {
          assert.equal((await stateOf(app)).limits.connectionsCheckingInterval, 1_000);
          const clients = await Promise.all(REQUEST_KINDS.map((k) => SlowClient.open(app, k)));
          for (const client of clients) {
            assert.equal(await client.closed(20_000), true);
            assert.equal(client.head, adapter.timeoutAnswer);
          }
          assert.equal((await get(app, '/parts/top')).status, 200);
        }),
    );
  });
};
