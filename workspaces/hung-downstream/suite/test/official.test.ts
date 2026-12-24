// NestJS on @nestjs/resilience, the official package (nvl-1065): the scenarios of nest.test.ts and
// leyyo.test.ts sent to presets of `ResilienceModule.forRoot`, run as policies inside the client of
// the warehouse, and to the decorators on a handler.
import { strict as assert } from 'node:assert';
import { afterAll, beforeAll, describe, test } from 'vitest';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { official } from './apps.ts';
import {
  burst,
  countOf,
  HANG_MS,
  OPEN_MS,
  quote,
  rssOf,
  sleep,
  startShop,
  TIMEOUT_MS,
  TRIES,
  Warehouse,
} from './warehouse.ts';

const TEST_MS = 60_000;
/** The calls of a burst. */
const CROWD = 40;
const TIMED_OUT = {
  statusCode: 504,
  error: 'Gateway Timeout',
  message: 'The operation timed out',
  code: 'TIMEOUT',
};
const OPEN = {
  statusCode: 503,
  error: 'Service Unavailable',
  message: 'Service temporarily unavailable',
  code: 'CIRCUIT_OPEN',
};
/** A line of NestJS's logger at a level above `LOG`. */
const ALARM = /\s(ERROR|WARN)\s/;

/** The output written after `from` characters. */
const since = (app: ShopApp, from: number): string => app.output.slice(from);

describe('NestJS on @nestjs/resilience: a downstream service that hangs', () => {
  let warehouse: Warehouse;
  let app: ShopApp;
  /** A second process, whose breaker has seen no call when nvl-t1093 sends its bursts. */
  let fresh: ShopApp;
  let rssAtStart = 0;

  beforeAll(async () => {
    warehouse = await Warehouse.start();
    app = await startShop('nest', warehouse, 'main', official);
    fresh = await startShop('nest', warehouse, 'main', official);
    rssAtStart = await rssOf(fresh);
  }, TEST_MS);

  afterAll(async () => {
    await fresh.stop();
    await app.stop();
    await warehouse.stop();
  });

  test(
    '[nvl-t1089] a time limit of a preset is a 504 with a code, the request is canceled at the warehouse through the signal of the attempt, and nothing is logged',
    async () => {
      await warehouse.clear();
      const from = app.output.length;
      const reply = await quote(app, 'timeout');
      assert.deepEqual(reply, { status: 504, body: TIMED_OUT });
      const stats = await warehouse.statsWhen((s) => s.canceled === 1);
      assert.deepEqual(
        { gets: stats.gets, canceled: stats.canceled, open: stats.open },
        { gets: 1, canceled: 1, open: 0 },
      );
      await sleep(200);
      // The 504 is an HttpException: the exception handler of NestJS does not log it.
      assert.doesNotMatch(since(app, from), ALARM);
    },
    TEST_MS,
  );

  test(
    '[nvl-t1090] a preset without a time limit gets none from the package: the try waits as long as the warehouse hangs, is not canceled, is answered 200 after the whole hang, and nothing is logged',
    async () => {
      await warehouse.clear();
      const from = app.output.length;
      const started = Date.now();
      const pending = quote(app, 'none');
      await sleep(TIMEOUT_MS * 2);
      const held = await warehouse.stats();
      assert.deepEqual(
        { gets: held.gets, open: held.open, canceled: held.canceled },
        { gets: 1, open: 1, canceled: 0 },
      );
      const reply = await pending;
      assert.deepEqual(reply, { status: 200, body: { sku: 'bike', available: 3 } });
      assert.ok(Date.now() - started >= HANG_MS - 50);
      assert.doesNotMatch(since(app, from), ALARM);
    },
    TEST_MS,
  );

  test(
    '[nvl-t1091] retries: a GET is tried three times, each canceled; a POST through the policy in the service three times, nothing refuses it; @Retry on a POST handler is inactive, said once at the start, and the POST goes once',
    async () => {
      await warehouse.clear();
      const retried = await quote(app, 'retry');
      assert.deepEqual(retried, { status: 504, body: TIMED_OUT });
      let stats = await warehouse.statsWhen((s) => s.canceled === TRIES);
      assert.deepEqual(
        { gets: stats.gets, canceled: stats.canceled },
        { gets: TRIES, canceled: TRIES },
      );

      await warehouse.clear();
      const policy = await app.send({
        method: 'POST',
        path: '/reservations/retry',
        body: { sku: 'bike' },
      });
      assert.deepEqual(policy, { status: 504, body: TIMED_OUT });
      stats = await warehouse.statsWhen((s) => s.canceled === TRIES);
      assert.deepEqual(
        { posts: stats.posts, canceled: stats.canceled },
        { posts: TRIES, canceled: TRIES },
      );

      await warehouse.clear();
      const entry = await app.send({
        method: 'POST',
        path: '/reservations/entry',
        body: { sku: 'bike' },
      });
      assert.deepEqual(entry, { status: 504, body: TIMED_OUT });
      await warehouse.statsWhen((s) => s.canceled === 1);
      // Longer than two waits would take: no second try is on its way.
      await sleep(TIMEOUT_MS + 700);
      stats = await warehouse.stats();
      assert.deepEqual({ posts: stats.posts, canceled: stats.canceled }, { posts: 1, canceled: 1 });
      assert.match(
        app.output,
        /WARN \[ResilienceModule\] @Retry\(\) on ReservationsController\.entry\(\) is inactive: it only re-runs safe operations \(GET, HEAD, OPTIONS, GraphQL queries\)\. If the handler is safe to repeat, use @Retry\(\{ idempotent: true \}\)\./,
      );
    },
    TEST_MS,
  );

  test(
    '[nvl-t1092] the circuit breaker counts every try: the fourth opens it (four requests) and its call is a 503 without a second try; open, 40 calls are 503 with Retry-After and nothing is sent; half open, two trial requests reopen it; the warehouse answering, it closes; nothing is logged',
    async () => {
      await warehouse.clear();
      const from = app.output.length;
      const first = await quote(app, 'breaker');
      assert.deepEqual(first, { status: 504, body: TIMED_OUT });
      const opening = await quote(app, 'breaker');
      assert.deepEqual(opening, { status: 503, body: OPEN });
      let stats = await warehouse.statsWhen((s) => s.open === 0);
      assert.equal(stats.gets, 4);

      const refused = await burst(app, 'breaker', CROWD, 'open');
      assert.equal(countOf(refused, 503), CROWD);
      assert.equal((await warehouse.stats()).gets, 4);
      const raw = await fetch(`${app.url}/quotes/breaker/raw`);
      assert.equal(raw.status, 503);
      const retryAfter = Number(raw.headers.get('retry-after'));
      assert.ok(retryAfter >= 1 && retryAfter <= OPEN_MS / 1000, String(retryAfter));

      // Half open, the warehouse still hanging: two trial calls go out, and it opens again.
      await sleep(OPEN_MS + 200);
      await warehouse.clear();
      const half = await burst(app, 'breaker', CROWD, 'half');
      assert.equal(countOf(half, 503) + countOf(half, 504), CROWD);
      stats = await warehouse.statsWhen((s) => s.open === 0);
      assert.equal(stats.gets, 2);

      // Half open, the warehouse answering: the trial calls close it.
      await warehouse.answer();
      await sleep(OPEN_MS + 200);
      const back = [
        await quote(app, 'breaker'),
        await quote(app, 'breaker'),
        await quote(app, 'breaker'),
      ];
      assert.deepEqual(
        back.map((r) => r.status),
        [200, 200, 200],
      );
      // Neither the opening, nor a refused call, nor the closing has a line in the log.
      assert.doesNotMatch(since(app, from), ALARM);
      assert.doesNotMatch(since(app, from), /circuit|breaker/i);
      await warehouse.hang();
    },
    TEST_MS,
  );

  test(
    '[nvl-t1093] requests piling up on a fresh process: 40 calls at once are 40 requests with a time limit, 120 with retries, at most 40 with the circuit and none for the next 40; afterwards no request is held and the memory stays under three times the start',
    async () => {
      await warehouse.clear();
      const limited = await burst(fresh, 'timeout', CROWD, 'limited');
      assert.equal(countOf(limited, 504), CROWD);
      let stats = await warehouse.statsWhen((s) => s.canceled === CROWD);
      assert.deepEqual(
        { gets: stats.gets, canceled: stats.canceled, open: stats.open },
        { gets: CROWD, canceled: CROWD, open: 0 },
      );

      await warehouse.clear();
      const retried = await burst(fresh, 'retry', CROWD, 'retried');
      assert.equal(countOf(retried, 504), CROWD);
      stats = await warehouse.statsWhen((s) => s.canceled === CROWD * TRIES);
      assert.deepEqual(
        { gets: stats.gets, canceled: stats.canceled, open: stats.open },
        { gets: CROWD * TRIES, canceled: CROWD * TRIES, open: 0 },
      );

      await warehouse.clear();
      const guarded = await burst(fresh, 'breaker', CROWD, 'guarded');
      assert.equal(countOf(guarded, 503) + countOf(guarded, 504), CROWD);
      stats = await warehouse.statsWhen((s) => s.open === 0);
      assert.ok(stats.gets >= 4 && stats.gets <= CROWD, `gets ${String(stats.gets)}`);
      const sent = stats.gets;
      const next = await burst(fresh, 'breaker', CROWD, 'next');
      assert.equal(countOf(next, 503), CROWD);
      assert.equal((await warehouse.stats()).gets, sent);

      assert.equal((await warehouse.statsWhen((s) => s.open === 0)).open, 0);
      const rss = await rssOf(fresh);
      assert.ok(rss < rssAtStart * 3, `rss ${String(rss)} against ${String(rssAtStart)} at start`);
      assert.equal(fresh.isRunning, true);
    },
    TEST_MS,
  );
});
