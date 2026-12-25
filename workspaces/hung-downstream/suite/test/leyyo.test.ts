// Leyyo: the warehouse accepts a request and does not answer; what each client of the shop does.
import { strict as assert } from 'node:assert';
import { afterAll, beforeAll, describe, test } from 'vitest';
import type { ShopApp, ShopReply } from '@leyyo/nest-vs-leyyo-shared/testing';
import {
  burst,
  countOf,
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

/** The error body of an answer, the four parts that are the same on every call. */
const named = (reply: ShopReply): object => {
  const { name, message, params, status } = reply.body as Record<string, unknown>;
  return { name, message, params, status };
};

const GATEWAY_TIMEOUT = {
  name: 'leyyo.core.GatewayTimeoutError',
  message: 'Gateway timeout',
  params: {},
  status: 504,
};
const INTERNAL = {
  name: 'leyyo.core.InternalError',
  message: 'Internal error',
  params: {},
  status: 500,
};

/** How often the text is in the output. */
const timesIn = (output: string, text: string): number => output.split(text).length - 1;

describe('Leyyo: a downstream service that hangs', () => {
  let warehouse: Warehouse;
  let app: ShopApp;
  let rssAtStart = 0;

  beforeAll(async () => {
    warehouse = await Warehouse.start();
    app = await startShop('leyyo', warehouse);
    rssAtStart = await rssOf(app);
  }, TEST_MS);

  afterAll(async () => {
    await app.stop();
    await warehouse.stop();
  });

  test(
    '[nvl-t903] a client without a time limit sends nothing: 500 at once, a developer error in the log',
    async () => {
      const reply = await quote(app, 'none');
      assert.deepEqual(named(reply), INTERNAL);
      const stats = await warehouse.stats();
      assert.equal(stats.gets, 0);
      const output = await app.outputMatching(/missing-timeout/);
      assert.match(output, /"code":"leyyo\.http\.client\.missing-timeout"/);
      assert.match(output, /Give a timeoutMs to the request, the client or the provider/);
    },
    TEST_MS,
  );

  test(
    '[nvl-t904] with a time limit the call is a 504 named GatewayTimeoutError and the request is canceled at the warehouse',
    async () => {
      await warehouse.clear();
      const reply = await quote(app, 'timeout');
      assert.deepEqual(named(reply), GATEWAY_TIMEOUT);
      const stats = await warehouse.statsWhen((s) => s.canceled === 1);
      assert.deepEqual(
        { gets: stats.gets, canceled: stats.canceled, open: stats.open, answered: stats.answered },
        { gets: 1, canceled: 1, open: 0, answered: 0 },
      );
      const output = await app.outputMatching(/did not answer within/);
      assert.match(output, /"name":"leyyo\.http\.HttpClientTimeoutError"/);
      assert.match(
        output,
        new RegExp(`/stock/bike did not answer within ${String(TIMEOUT_MS)} ms`),
      );
    },
    TEST_MS,
  );

  test(
    '[nvl-t905] retry: a GET is sent three times, each try canceled at its own time limit; one log line for the call, none per try',
    async () => {
      await warehouse.clear();
      const reply = await quote(app, 'retry', 'tried');
      assert.deepEqual(named(reply), GATEWAY_TIMEOUT);
      const stats = await warehouse.statsWhen((s) => s.canceled === TRIES);
      assert.deepEqual(
        { gets: stats.gets, canceled: stats.canceled, open: stats.open },
        { gets: TRIES, canceled: TRIES, open: 0 },
      );
      const output = await app.outputMatching(/stock\/tried did not answer/);
      assert.equal(timesIn(output, '/stock/tried did not answer within'), 2, output);
      assert.equal(timesIn(output, '"target":"QuotesController.retry"'), 1);
      assert.doesNotMatch(output, /tried again/);
    },
    TEST_MS,
  );

  test(
    '[nvl-t906] retry: a POST through the same client is sent once; asking for its retry without naming the method is refused before anything is sent',
    async () => {
      await warehouse.clear();
      const once = await app.send({
        method: 'POST',
        path: '/reservations/retry',
        body: { sku: 'bike' },
      });
      assert.deepEqual(named(once), GATEWAY_TIMEOUT);
      const stats = await warehouse.statsWhen((s) => s.canceled === 1);
      assert.deepEqual({ posts: stats.posts, canceled: stats.canceled }, { posts: 1, canceled: 1 });

      const refused = await app.send({
        method: 'POST',
        path: '/reservations/retry-unsafe',
        body: { sku: 'bike' },
      });
      assert.deepEqual(named(refused), INTERNAL);
      assert.equal((await warehouse.stats()).posts, 1);
      const output = await app.outputMatching(/unsafe-retry/);
      assert.match(output, /"code":"leyyo\.http\.client\.unsafe-retry"/);
      assert.match(output, /A retry of a POST may change something twice; name it in methods/);
    },
    TEST_MS,
  );

  test(
    '[nvl-t1131] retry: the same POST in a retry written by hand around the call (`retryTool.run` of @leyyo/util-retry, the counterpart of a NestJS policy in a service) is sent three times, as on NestJS (nvl-t1091): a generic retry does not know the method',
    async () => {
      await warehouse.clear();
      const wrapped = await app.send({
        method: 'POST',
        path: '/reservations/retry-wrapped',
        body: { sku: 'bike' },
      });
      assert.deepEqual(named(wrapped), GATEWAY_TIMEOUT);
      const stats = await warehouse.statsWhen((s) => s.canceled === TRIES);
      assert.deepEqual(
        { posts: stats.posts, canceled: stats.canceled },
        { posts: TRIES, canceled: TRIES },
      );
    },
    TEST_MS,
  );

  test(
    '[nvl-t907] retry: the waits before the second try differ from call to call (jitter), and no try comes before the time limit of the one before it',
    async () => {
      await warehouse.clear();
      const calls = 12;
      const replies = await burst(app, 'retry', calls, 'jitter');
      assert.equal(countOf(replies, 504), calls);
      const stats = await warehouse.statsWhen((s) => s.canceled === calls * TRIES);
      assert.equal(stats.gets, calls * TRIES);
      const firstGaps = Object.values(stats.arrivals).map((times) => {
        assert.equal(times.length, TRIES);
        return (times[1] ?? 0) - (times[0] ?? 0);
      });
      assert.equal(firstGaps.length, calls);
      // The timers of two processes are compared: a few milliseconds of slack.
      assert.ok(Math.min(...firstGaps) >= TIMEOUT_MS - 20, JSON.stringify(firstGaps));
      assert.ok(new Set(firstGaps).size > calls / 2, JSON.stringify(firstGaps));
      assert.ok(Math.max(...firstGaps) - Math.min(...firstGaps) >= 10, JSON.stringify(firstGaps));
    },
    TEST_MS,
  );

  test(
    '[nvl-t908] circuit: after four failed tries the circuit opens; the call whose try opened it answers the 504 it waited for, the next calls are 503 at once and nothing reaches the warehouse',
    async () => {
      await warehouse.clear();
      const first = await quote(app, 'breaker');
      assert.deepEqual(named(first), GATEWAY_TIMEOUT);
      assert.equal((await warehouse.stats()).gets, TRIES);

      // The fourth failed try opens it: this call's first try, and its retries are not sent. The
      // call answers the time-out it waited for (`@leyyo/http` 2.0.55; 503 of the circuit before).
      const second = await quote(app, 'breaker');
      assert.deepEqual(named(second), GATEWAY_TIMEOUT);
      assert.equal((await warehouse.stats()).gets, TRIES + 1);

      const response = await fetch(`${app.url}/quotes/breaker/bike`);
      assert.equal(response.status, 503);
      assert.equal(response.headers.get('retry-after'), null);
      const replies = await burst(app, 'breaker', CROWD, 'open');
      assert.equal(countOf(replies, 503), CROWD);
      assert.equal((await warehouse.stats()).gets, TRIES + 1);

      const output = await app.outputMatching(/CircuitOpenError/);
      assert.equal(timesIn(output, '"message":"circuit opened"'), 1);
      assert.match(
        output,
        new RegExp(
          `"level":"warn","logger":"leyyo\\.util\\.Circuit","message":"circuit opened","fields":\\{"circuit":"warehouse","openMs":${String(OPEN_MS)}\\}`,
        ),
      );
      // A call the circuit refused is one warning line with the error's name and reason, no stack
      // (since `@leyyo/server` of 2026-12-24; an error line with the whole error before).
      assert.match(
        output,
        /"level":"warn","logger":"QuotesController","message":"handler refused the call","fields":\{"context":"http","target":"QuotesController\.breaker","status":503,"error":"leyyo\.util\.circuit\.CircuitOpenError","reason":"the circuit warehouse is open; try again in \d+ ms"\}/,
      );
    },
    TEST_MS,
  );

  test(
    '[nvl-t909] circuit: after its open time two trial calls go out and the rest fail at once; once the warehouse answers, the trials close the circuit',
    async () => {
      // Still hanging: the circuit of nvl-t908 lets its two trial calls through and opens again.
      await sleep(OPEN_MS + 200);
      const before = (await warehouse.stats()).gets;
      const trials = await burst(app, 'breaker', CROWD, 'trial');
      assert.equal(countOf(trials, 503) + countOf(trials, 504), CROWD);
      const stats = await warehouse.statsWhen((s) => s.open === 0);
      assert.equal(stats.gets - before, 2);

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
      const output = await app.outputMatching(/circuit closed/);
      assert.match(
        output,
        /"level":"info","logger":"leyyo\.util\.Circuit","message":"circuit closed","fields":\{"circuit":"warehouse"\}/,
      );
      assert.equal(timesIn(output, '"message":"circuit opened"'), 2);
      await warehouse.hang();
    },
    TEST_MS,
  );

  test(
    '[nvl-t910] requests piling up: 40 calls at once are 40 requests held at the warehouse with a time limit, 120 with retries, at most 40 with the circuit, and none for the next 40',
    async () => {
      await warehouse.clear();
      const limited = await burst(app, 'timeout', CROWD, 'limited');
      assert.equal(countOf(limited, 504), CROWD);
      let stats = await warehouse.statsWhen((s) => s.canceled === CROWD);
      assert.deepEqual(
        { gets: stats.gets, canceled: stats.canceled, open: stats.open },
        { gets: CROWD, canceled: CROWD, open: 0 },
      );

      await warehouse.clear();
      const retried = await burst(app, 'retry', CROWD, 'retried');
      assert.equal(countOf(retried, 504), CROWD);
      stats = await warehouse.statsWhen((s) => s.canceled === CROWD * TRIES);
      assert.deepEqual(
        { gets: stats.gets, canceled: stats.canceled, open: stats.open },
        { gets: CROWD * TRIES, canceled: CROWD * TRIES, open: 0 },
      );

      await warehouse.clear();
      const guarded = await burst(app, 'breaker', CROWD, 'guarded');
      assert.equal(countOf(guarded, 503) + countOf(guarded, 504), CROWD);
      stats = await warehouse.statsWhen((s) => s.open === 0);
      assert.ok(stats.gets >= 4 && stats.gets <= CROWD, `gets ${String(stats.gets)}`);
      const sent = stats.gets;
      const next = await burst(app, 'breaker', CROWD, 'next');
      assert.equal(countOf(next, 503), CROWD);
      assert.equal((await warehouse.stats()).gets, sent);
    },
    TEST_MS,
  );

  test(
    '[nvl-t911] afterwards the process holds no request of the warehouse, answers, and its memory stays under three times the start',
    async () => {
      const stats = await warehouse.statsWhen((s) => s.open === 0);
      assert.equal(stats.open, 0);
      await warehouse.answer();
      const reply = await quote(app, 'timeout');
      assert.deepEqual(reply, { status: 200, body: { sku: 'bike', available: 3 } });
      const rss = await rssOf(app);
      assert.ok(rss < rssAtStart * 3, `rss ${String(rss)} against ${String(rssAtStart)} at start`);
      assert.equal(app.isRunning, true);
    },
    TEST_MS,
  );
});

describe('Leyyo on axios: a downstream service that hangs', () => {
  let warehouse: Warehouse;
  let app: ShopApp;

  beforeAll(async () => {
    warehouse = await Warehouse.start();
    app = await startShop('leyyo', warehouse, 'axios.main');
  }, TEST_MS);

  afterAll(async () => {
    await app.stop();
    await warehouse.stop();
  });

  test(
    '[nvl-t991] the same clients on `@leyyo/http-axios` (`node:http`) instead of `fetch`: the time limit is a 504 named GatewayTimeoutError and the request is canceled at the warehouse, as on fetch (nvl-t904)',
    async () => {
      await warehouse.clear();
      const reply = await quote(app, 'timeout');
      assert.deepEqual(named(reply), GATEWAY_TIMEOUT);
      const stats = await warehouse.statsWhen((s) => s.canceled === 1);
      assert.deepEqual(
        { gets: stats.gets, canceled: stats.canceled, open: stats.open, answered: stats.answered },
        { gets: 1, canceled: 1, open: 0, answered: 0 },
      );
      const output = await app.outputMatching(/did not answer within/);
      assert.match(output, /"name":"leyyo\.http\.HttpClientTimeoutError"/);
    },
    TEST_MS,
  );
});
