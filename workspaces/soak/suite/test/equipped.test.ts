// The equipped rows: the shop with a rate limit and Prometheus metrics, the two things that keep
// something per caller or per route. What they keep, and whether it stays bounded.
import { strict as assert } from 'node:assert';
import { afterAll, beforeAll, describe, test } from 'vitest';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';
import { Load, mib, PRODUCTION, sleep } from './load.ts';

const START_TIMEOUT_MS = 60_000;
const TEST_TIMEOUT_MS = 120_000;
const TOKEN = 'Foobar123!!';
const BEARER = { Authorization: `Bearer ${TOKEN}` };
/** The window of the limit in the suite, so its counters expire while a test waits. */
const WINDOW_MS = 2_000;
const MIB = 1024 * 1024;

/** The `http_server_*` series of a scrape. */
const httpSeries = (series: readonly string[]): string[] =>
  series.filter((line) => line.startsWith('http_server_'));

describe('Leyyo with the rate limit and the metrics', () => {
  let app: ShopApp;
  let load: Load;

  beforeAll(async () => {
    app = await apps.start('leyyo', 'equipped.main', {
      ...PRODUCTION,
      INFRA_METRICS_TOKEN: TOKEN,
      CALLER_IP_TRUSTED_PROXIES: '127.0.0.1',
      CALLER_LIMIT_WINDOW_MS: String(WINDOW_MS),
    });
    load = new Load(app);
  }, START_TIMEOUT_MS);

  afterAll(async () => {
    load.close();
    await app.stop();
  });

  test(
    '[nvl-t961] Leyyo: 4,000 addresses nobody asked for before add no series; a path no route takes is counted under an empty route',
    async () => {
      await load.run(200, { callers: 200 });
      await load.series('/infra/metrics', BEARER);
      const before = httpSeries(await load.series('/infra/metrics', BEARER));
      const counts = await load.run(4_000, {
        kinds: ['unknown-bike', 'no-route'],
        callers: 4_000,
      });
      const after = httpSeries(await load.series('/infra/metrics', BEARER));
      assert.deepEqual(counts['unknown-bike'], { 404: 2_000 });
      assert.deepEqual(counts['no-route'], { 404: 2_000 });
      assert.equal(after.length, before.length, after.join('\n'));
      assert.ok(after.some((line) => line.includes('route="",status="404"')));
      assert.ok(after.some((line) => line.includes('route="/bikes/:bikeId",status="404"')));
      assert.ok(!after.some((line) => line.includes('nope') || /route="\/bikes\/\d/.test(line)));
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t962] Leyyo: one counter per caller for all routes, none for a path no route takes; the counters end with their window, and 10,000 callers later the heap is under 2 times what it was',
    async () => {
      const first = { 'X-Forwarded-For': '10.200.0.1' };
      const list = await load.call('GET', '/bikes?limit=1', first);
      const read = await load.call('GET', '/bikes/1', first);
      const made = await load.call('GET', '/nope/1', first);
      const next = await load.call('GET', '/bikes/2', first);
      const other = await load.call('GET', '/bikes/1', { 'X-Forwarded-For': '10.200.0.2' });
      assert.equal(list.headers['ratelimit'], '"app";a=99;w=2');
      assert.equal(read.headers['ratelimit'], '"app";a=98;w=2');
      assert.equal(made.status, 404);
      assert.equal(made.headers['ratelimit'], undefined);
      assert.equal(next.headers['ratelimit'], '"app";a=97;w=2');
      assert.equal(other.headers['ratelimit'], '"app";a=99;w=2');

      const early = await load.collected();
      const counts = await load.run(10_000, { callers: 10_000 });
      assert.equal(counts.list[429], undefined);
      await sleep(WINDOW_MS + 500);
      const late = await load.collected();
      assert.ok(
        late.heapUsed < early.heapUsed * 2,
        `heapUsed ${mib(early.heapUsed)} before, ${mib(late.heapUsed)} after 10,000 callers`,
      );
      const fresh = await load.call('GET', '/bikes/1', first);
      assert.equal(fresh.headers['ratelimit'], '"app";a=99;w=2');
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t963] Leyyo: the first caller with an address loads the geo data of `@leyyo/caller-ip`, about 100 MiB outside the heap; `CALLER_IP_GEO=false` leaves it out',
    async () => {
      const withGeo = await load.collected();
      assert.ok(withGeo.arrayBuffers > 80 * MIB, `arrayBuffers ${mib(withGeo.arrayBuffers)}`);

      const plain = await apps.start('leyyo', 'equipped.main', {
        ...PRODUCTION,
        INFRA_METRICS_TOKEN: TOKEN,
        CALLER_IP_TRUSTED_PROXIES: '127.0.0.1',
        CALLER_IP_GEO: 'false',
      });
      const second = new Load(plain);
      try {
        await second.run(200, { callers: 200 });
        const withoutGeo = await second.collected();
        assert.ok(
          withoutGeo.arrayBuffers < 10 * MIB,
          `arrayBuffers ${mib(withoutGeo.arrayBuffers)}`,
        );
      } finally {
        second.close();
        await plain.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );
});

describe('NestJS with the throttler and the written metrics', () => {
  let app: ShopApp;
  let load: Load;

  beforeAll(async () => {
    app = await apps.start('nest', 'equipped.main', {
      ...PRODUCTION,
      TRUST_PROXY: 'loopback',
      THROTTLE_TTL_MS: String(WINDOW_MS),
    });
    load = new Load(app);
  }, START_TIMEOUT_MS);

  afterAll(async () => {
    load.close();
    await app.stop();
  });

  test(
    '[nvl-t964] NestJS: with the route template as the label, 4,000 addresses nobody asked for before add no series; a path no route takes has none',
    async () => {
      await load.run(200, { callers: 200 });
      // The scrape is a request the interceptor measures too, so the first one adds its series.
      await load.series('/metrics');
      const before = httpSeries(await load.series('/metrics'));
      const counts = await load.run(4_000, {
        kinds: ['unknown-bike', 'no-route'],
        callers: 4_000,
      });
      const after = httpSeries(await load.series('/metrics'));
      assert.deepEqual(counts['unknown-bike'], { 404: 2_000 });
      assert.deepEqual(counts['no-route'], { 404: 2_000 });
      assert.equal(after.length, before.length, after.join('\n'));
      assert.ok(after.some((line) => line.includes('route="/bikes/:bikeId",status="404"')));
      assert.ok(!after.some((line) => line.includes('nope') || /route="\/bikes\/\d/.test(line)));
      assert.ok(!after.some((line) => line.includes('route=""')));
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t965] NestJS: the throttler keeps a counter per caller and route, none for a path no route takes; the counters end with their window, and 10,000 callers later the heap is under 2 times what it was',
    async () => {
      const first = { 'X-Forwarded-For': '10.200.0.1' };
      const list = await load.call('GET', '/bikes?limit=1', first);
      const read = await load.call('GET', '/bikes/1', first);
      const again = await load.call('GET', '/bikes/2', first);
      const made = await load.call('GET', '/nope/1', first);
      const next = await load.call('GET', '/bikes/3', first);
      const other = await load.call('GET', '/bikes/1', { 'X-Forwarded-For': '10.200.0.2' });
      assert.equal(list.headers['x-ratelimit-remaining'], '99');
      assert.equal(read.headers['x-ratelimit-remaining'], '99');
      assert.equal(again.headers['x-ratelimit-remaining'], '98');
      assert.equal(made.status, 404);
      assert.equal(made.headers['x-ratelimit-remaining'], undefined);
      assert.equal(next.headers['x-ratelimit-remaining'], '97');
      assert.equal(other.headers['x-ratelimit-remaining'], '99');

      const early = await load.collected();
      const counts = await load.run(10_000, { callers: 10_000 });
      assert.equal(counts.list[429], undefined);
      await sleep(WINDOW_MS + 500);
      const late = await load.collected();
      assert.ok(
        late.heapUsed < early.heapUsed * 2,
        `heapUsed ${mib(early.heapUsed)} before, ${mib(late.heapUsed)} after 10,000 callers`,
      );
      const fresh = await load.call('GET', '/bikes/1', first);
      assert.equal(fresh.headers['x-ratelimit-remaining'], '99');
    },
    TEST_TIMEOUT_MS,
  );
});

describe('NestJS with the address of the request as the label', () => {
  test(
    '[nvl-t966] NestJS: with `request.path` as the label, every bike id asked for adds series of its own: 2,000 ids, over 20,000 series',
    async () => {
      const app = await apps.start('nest', 'raw-label.main', PRODUCTION);
      const load = new Load(app);
      try {
        await load.run(200);
        const before = await load.series('/metrics');
        const sizeBefore = (await load.call('GET', '/metrics')).body.length;
        await load.run(2_000, { kinds: ['unknown-bike'] });
        const after = await load.series('/metrics');
        const sizeAfter = (await load.call('GET', '/metrics')).body.length;
        assert.ok(
          after.length - before.length > 20_000,
          `${String(before.length)} series before, ${String(after.length)} after`,
        );
        assert.ok(
          sizeAfter > sizeBefore + 2_000_000,
          `${String(sizeBefore)} to ${String(sizeAfter)} bytes`,
        );
        assert.ok(after.some((line) => line.includes('route="/bikes/1000000')));
      } finally {
        load.close();
        await app.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );
});
