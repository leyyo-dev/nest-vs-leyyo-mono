// NestJS: the warehouse accepts a request and does not answer; what `HttpService` does as the
// documentation uses it, with rxjs by hand, and with axios-retry and opossum.
import { strict as assert } from 'node:assert';
import { afterAll, beforeAll, describe, test } from 'vitest';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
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
const INTERNAL = { statusCode: 500, message: 'Internal server error' };
const UNAVAILABLE = {
  message: 'The warehouse is not available',
  error: 'Service Unavailable',
  statusCode: 503,
};

/** The lines of the output. */
const linesOf = (output: string): number => output.split('\n').length;

describe('NestJS as documented: a downstream service that hangs', () => {
  let warehouse: Warehouse;
  let app: ShopApp;

  beforeAll(async () => {
    warehouse = await Warehouse.start();
    app = await startShop('nest', warehouse);
  }, TEST_MS);

  afterAll(async () => {
    await app.stop();
    await warehouse.stop();
  });

  test(
    '[nvl-t912] without a time limit every call waits as long as the warehouse hangs: 20 calls are 20 requests held, none canceled, 200 after the whole hang',
    async () => {
      const calls = 20;
      const started = Date.now();
      const pending = burst(app, 'none', calls, 'held');
      // Twice the time limit the other rows have: nothing has given up.
      await sleep(TIMEOUT_MS * 2);
      const held = await warehouse.stats();
      assert.deepEqual(
        { gets: held.gets, open: held.open, canceled: held.canceled },
        { gets: calls, open: calls, canceled: 0 },
      );
      const replies = await pending;
      assert.equal(countOf(replies, 200), calls);
      assert.ok(Date.now() - started >= HANG_MS - 50);
      assert.equal((await warehouse.stats()).answered, calls);
      assert.doesNotMatch(app.output, /ERROR|WARN/);
    },
    TEST_MS,
  );

  test(
    '[nvl-t913] with the timeout of axios the call is a plain 500, the request is canceled at the warehouse, and the log gets the whole AxiosError',
    async () => {
      await warehouse.clear();
      const before = linesOf(app.output);
      const reply = await quote(app, 'timeout');
      assert.deepEqual(reply, { status: 500, body: INTERNAL });
      const stats = await warehouse.statsWhen((s) => s.canceled === 1);
      assert.deepEqual(
        { gets: stats.gets, canceled: stats.canceled, open: stats.open },
        { gets: 1, canceled: 1, open: 0 },
      );
      const output = await app.outputMatching(/timeout of/);
      assert.match(
        output,
        new RegExp(
          `ERROR \\[ExceptionsHandler\\] <ref \\*1> AxiosError: timeout of ${String(TIMEOUT_MS)}ms exceeded`,
        ),
      );
      assert.match(output, /code: 'ECONNABORTED'/);
      await sleep(200);
      assert.ok(linesOf(app.output) - before > 300, String(linesOf(app.output) - before));
    },
    TEST_MS,
  );

  test(
    '[nvl-t914] the retry written with rxjs sends a GET three times, and a POST three times too: nothing refuses it',
    async () => {
      await warehouse.clear();
      const reply = await quote(app, 'retry');
      assert.deepEqual(reply, { status: 500, body: INTERNAL });
      let stats = await warehouse.statsWhen((s) => s.canceled === TRIES);
      assert.deepEqual(
        { gets: stats.gets, canceled: stats.canceled },
        { gets: TRIES, canceled: TRIES },
      );

      await warehouse.clear();
      const reserved = await app.send({
        method: 'POST',
        path: '/reservations/retry',
        body: { sku: 'bike' },
      });
      assert.deepEqual(reserved, { status: 500, body: INTERNAL });
      stats = await warehouse.statsWhen((s) => s.canceled === TRIES);
      assert.deepEqual(
        { posts: stats.posts, canceled: stats.canceled },
        { posts: TRIES, canceled: TRIES },
      );
    },
    TEST_MS,
  );

  test(
    '[nvl-t915] no circuit breaker in NestJS: 40 calls at once are 120 requests at the warehouse, the next 40 another 120; the process answers afterwards',
    async () => {
      await warehouse.clear();
      const rssAtStart = await rssOf(app);
      const first = await burst(app, 'retry', CROWD, 'first');
      assert.equal(countOf(first, 500), CROWD);
      const next = await burst(app, 'retry', CROWD, 'next');
      assert.equal(countOf(next, 500), CROWD);
      const stats = await warehouse.statsWhen((s) => s.canceled === 2 * CROWD * TRIES);
      assert.deepEqual(
        { gets: stats.gets, canceled: stats.canceled, open: stats.open },
        { gets: 2 * CROWD * TRIES, canceled: 2 * CROWD * TRIES, open: 0 },
      );

      await warehouse.answer();
      const reply = await quote(app, 'retry');
      assert.deepEqual(reply, { status: 200, body: { sku: 'bike', available: 3 } });
      const rss = await rssOf(app);
      assert.ok(rss < rssAtStart * 3, `rss ${String(rss)} against ${String(rssAtStart)} at start`);
    },
    TEST_MS,
  );
});

describe('NestJS with axios-retry and opossum: a downstream service that hangs', () => {
  let warehouse: Warehouse;
  let app: ShopApp;
  /** A second process, whose breaker has seen no call when nvl-t918 sends its burst. */
  let fresh: ShopApp;
  let rssAtStart = 0;

  beforeAll(async () => {
    warehouse = await Warehouse.start();
    app = await startShop('nest', warehouse, 'community.main');
    fresh = await startShop('nest', warehouse, 'community.main');
    rssAtStart = await rssOf(fresh);
  }, TEST_MS);

  afterAll(async () => {
    await fresh.stop();
    await app.stop();
    await warehouse.stop();
  });

  test(
    '[nvl-t916] axios-retry as its README sets it up does not try a timeout again: one request; told to, it sends a GET three times and a POST once',
    async () => {
      await warehouse.clear();
      const byDefault = await quote(app, 'retry-default');
      assert.deepEqual(byDefault, { status: 500, body: INTERNAL });
      await warehouse.statsWhen((s) => s.canceled === 1);
      // Longer than its two waits would take: no second try is on its way.
      await sleep(TIMEOUT_MS + 700);
      let stats = await warehouse.stats();
      assert.deepEqual({ gets: stats.gets, canceled: stats.canceled }, { gets: 1, canceled: 1 });

      await warehouse.clear();
      const told = await quote(app, 'retry');
      assert.deepEqual(told, { status: 500, body: INTERNAL });
      stats = await warehouse.statsWhen((s) => s.canceled === TRIES);
      assert.deepEqual(
        { gets: stats.gets, canceled: stats.canceled },
        { gets: TRIES, canceled: TRIES },
      );

      await warehouse.clear();
      const reserved = await app.send({
        method: 'POST',
        path: '/reservations/retry',
        body: { sku: 'bike' },
      });
      assert.deepEqual(reserved, { status: 500, body: INTERNAL });
      await warehouse.statsWhen((s) => s.canceled === 1);
      await sleep(TIMEOUT_MS + 700);
      stats = await warehouse.stats();
      assert.deepEqual({ posts: stats.posts, canceled: stats.canceled }, { posts: 1, canceled: 1 });
    },
    TEST_MS,
  );

  test(
    '[nvl-t917] opossum with its own time limit answers at the limit and leaves the request open at the warehouse: it is not canceled',
    async () => {
      await warehouse.clear();
      const reply = await quote(app, 'breaker-only');
      assert.deepEqual(reply, { status: 500, body: INTERNAL });
      const output = await app.outputMatching(/Timed out after/);
      assert.match(
        output,
        new RegExp(`ERROR \\[ExceptionsHandler\\] Error: Timed out after ${String(TIMEOUT_MS)}ms`),
      );
      await sleep(TIMEOUT_MS);
      const stats = await warehouse.stats();
      assert.deepEqual(
        { gets: stats.gets, open: stats.open, canceled: stats.canceled },
        { gets: 1, open: 1, canceled: 0 },
      );
      // It ends when the warehouse answers, for nobody.
      const done = await warehouse.statsWhen((s) => s.open === 0);
      assert.deepEqual(
        { answered: done.answered, canceled: done.canceled },
        { answered: 1, canceled: 0 },
      );
    },
    TEST_MS,
  );

  test(
    '[nvl-t918] opossum around the retried call: four failed calls (12 requests) open it, then 503 by hand or a plain 500 without it, nothing sent; one trial call closes it; on a fresh process 40 calls at once are 120 requests, the next 40 none',
    async () => {
      await warehouse.clear();
      const failed = await burst(app, 'breaker', 4, 'failed');
      assert.equal(countOf(failed, 500), 4);
      assert.equal((await warehouse.stats()).gets, 4 * TRIES);
      const open = await quote(app, 'breaker');
      assert.deepEqual(open, { status: 503, body: UNAVAILABLE });
      const raw = await quote(app, 'breaker-raw');
      assert.deepEqual(raw, { status: 500, body: INTERNAL });
      assert.match(
        await app.outputMatching(/Breaker is open/),
        /ERROR \[ExceptionsHandler\] Error: Breaker is open/,
      );
      const refused = await burst(app, 'breaker', CROWD, 'open');
      assert.equal(countOf(refused, 503), CROWD);
      assert.equal((await warehouse.stats()).gets, 4 * TRIES);

      // Half open, the warehouse answering: the one trial call closes the breaker.
      await warehouse.answer();
      await sleep(OPEN_MS + 200);
      const back = [await quote(app, 'breaker'), await quote(app, 'breaker')];
      assert.deepEqual(
        back.map((r) => r.status),
        [200, 200],
      );

      // A fresh process, the warehouse hanging: every call of a burst is in flight before one failed.
      await warehouse.hang();
      await warehouse.clear();
      const crowd = await burst(fresh, 'breaker', CROWD, 'crowd');
      assert.equal(countOf(crowd, 500) + countOf(crowd, 503), CROWD);
      const stats = await warehouse.statsWhen((s) => s.open === 0 && s.canceled === s.gets);
      assert.equal(stats.gets, CROWD * TRIES);
      const next = await burst(fresh, 'breaker', CROWD, 'next');
      assert.equal(countOf(next, 503), CROWD);
      assert.equal((await warehouse.stats()).gets, CROWD * TRIES);

      const rss = await rssOf(fresh);
      assert.ok(rss < rssAtStart * 3, `rss ${String(rss)} against ${String(rssAtStart)} at start`);
      assert.equal(fresh.isRunning, true);
    },
    TEST_MS,
  );
});
