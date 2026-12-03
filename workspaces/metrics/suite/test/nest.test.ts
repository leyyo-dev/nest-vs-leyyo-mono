// nvl-33, the NestJS rows (`ly-postgres`, `ly-kafka-test`, `ly-redis`; skipped without them). The
// same shop four times: as the documentation sets it up, with `@willsoto/nestjs-prometheus`
// registered, with the metrics a developer writes on top of it, and with `@nestjs/observe`. Each
// gets the same request mix as the Leyyo application and is scraped at `/metrics`.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { runName, until, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';
import {
  isRuntime,
  labelValues,
  namingBreaks,
  ownFamilies,
  parseExposition,
  seriesCounts,
  seriesOf,
  valueOf,
  type Scrape,
} from './exposition.ts';
import { FakeCollector } from './fake-collector.ts';
import {
  Fixtures,
  idsIn,
  IS_SERVER_MISSING,
  runMix,
  scrape,
  type ScrapeReply,
} from './fixtures.ts';

const TOKEN = 'Foobar123!!';
const METRICS = '/metrics';
const SETUP_TIMEOUT_MS = 150_000;
const TEST_TIMEOUT_MS = 90_000;
const MIX_STATUSES = [
  200, 200, 200, 200, 200, 200, 200, 200, 200, 200, 404, 400, 404, 404, 404, 204, 204, 204,
];
const NOT_FOUND = { message: 'Cannot GET /metrics', error: 'Not Found', statusCode: 404 };

/** The entries of the Nest application, by the name of their row. */
const ENTRIES = {
  documented: 'main',
  registered: 'prom.main',
  written: 'written.main',
  observe: 'observe.main',
} as const;
type Row = keyof typeof ENTRIES;
const ROWS = Object.keys(ENTRIES) as Row[];

const fixtures = new Fixtures(runName());
const collector = new FakeCollector();
const isOwn = (name: string): boolean => !isRuntime(name);
const running = {} as Record<Row, ShopApp>;
const statuses = {} as Record<Row, number[]>;
let registered: ScrapeReply;
let written: ScrapeReply;
let writtenFirst: Scrape;
let writtenSecond: Scrape;

/** A span of a batch of the agent with the spans below it, flattened to `class.method`. */
interface Span {
  readonly c?: string;
  readonly m?: string;
  readonly ch?: readonly Span[];
}
const spanNames = (spans: readonly Span[] = []): string[] =>
  spans.flatMap((s) => [`${s.c ?? ''}.${s.m ?? ''}`, ...spanNames(s.ch)]);

describe.skipIf(IS_SERVER_MISSING)('nest', () => {
  beforeAll(async () => {
    await fixtures.create();
    const endpoint = await collector.start();
    await Promise.all(ROWS.map((row) => fixtures.createTopic(`nest-${row}`)));
    const started = await Promise.all(
      ROWS.map((row) =>
        apps.start(
          'nest',
          ENTRIES[row],
          fixtures.envOf(`nest-${row}`, { METRICS_TOKEN: TOKEN, OBSERVE_ENDPOINT: endpoint }),
        ),
      ),
    );
    for (const [index, row] of ROWS.entries()) {
      const app = started[index];
      assert.ok(app !== undefined);
      running[row] = app;
    }
    const mixed = await Promise.all(ROWS.map((row) => runMix(running[row])));
    for (const [index, row] of ROWS.entries()) {
      statuses[row] = mixed[index] ?? [];
    }
    registered = await scrape(running.registered, METRICS);
    // One scrape before the first, as for the Leyyo application.
    await scrape(running.written, METRICS, TOKEN);
    written = await scrape(running.written, METRICS, TOKEN);
    writtenFirst = parseExposition(written.text);
    await runMix(running.written);
    writtenSecond = parseExposition((await scrape(running.written, METRICS, TOKEN)).text);
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await Promise.all(Object.values(running).map((app) => app.stop()));
    await collector.stop();
    await fixtures.drop();
  });

  test('[nvl-t770] Nest as documented: the mix runs, and no route serves metrics (404)', async () => {
    assert.deepEqual(statuses.documented, MIX_STATUSES);
    const reply = await scrape(running.documented, METRICS);
    assert.equal(reply.status, 404);
    assert.deepEqual(JSON.parse(reply.text), NOT_FOUND);
  });

  test('[nvl-t771] Nest with @willsoto/nestjs-prometheus registered: /metrics answers anyone, with the process metrics of the client and no family of the shop', () => {
    assert.deepEqual(statuses.registered, MIX_STATUSES);
    assert.equal(registered.status, 200);
    assert.equal(registered.contentType, 'text/plain; version=0.0.4; charset=utf-8');
    const scraped = parseExposition(registered.text);
    assert.deepEqual(ownFamilies(scraped), []);
    assert.equal(scraped.size, 29);
    assert.doesNotMatch(registered.text, /http|kafka|queue|job|cron|sql|query|cache|bikes|orders/i);
  });

  test("[nvl-t772] Nest with the module registered, names and labels: the client's own names, no service or env label", () => {
    const scraped = parseExposition(registered.text);
    assert.deepEqual(namingBreaks(scraped), [
      'nodejs_active_handles_total: gauge',
      'nodejs_active_requests_total: gauge',
      'nodejs_active_resources_total: gauge',
      'nodejs_eventloop_utilization_histogram: histogram without a base unit',
    ]);
    const samples = [...scraped.values()].flatMap((f) => f.samples);
    assert.deepEqual(
      samples.filter((s) => 'service' in s.labels || 'env' in s.labels),
      [],
    );
  });

  test(
    '[nvl-t773] Nest, the written row, the token: the guard the developer wrote refuses a call without it (401) and lets its holder scrape',
    async () => {
      const none = await scrape(running.written, METRICS);
      assert.equal(none.status, 401);
      assert.deepEqual(JSON.parse(none.text), { message: 'Unauthorized', statusCode: 401 });
      assert.equal(none.challenge, null);
      assert.equal((await scrape(running.written, METRICS, 'Foobar123')).status, 401);
      assert.equal(written.status, 200);
      assert.equal(written.contentType, 'text/plain; version=0.0.4; charset=utf-8');
    },
    TEST_TIMEOUT_MS,
  );

  test('[nvl-t774] Nest, the written row: the four families the developer defined fill, with the route template; a request no route took is not counted', () => {
    assert.deepEqual(statuses.written, MIX_STATUSES);
    assert.deepEqual(ownFamilies(writtenFirst), [
      'http_server_request_duration_seconds histogram',
      'http_server_requests_total counter',
      'kafka_message_duration_seconds histogram',
      'kafka_messages_consumed_total counter',
    ]);
    const topic = fixtures.topicOf('nest-written');
    assert.equal(
      valueOf(writtenFirst, 'kafka_messages_consumed_total', { topic, result: 'ok' }),
      3,
    );
    assert.equal(valueOf(writtenFirst, 'kafka_message_duration_seconds_count', { topic }), 3);
    assert.deepEqual(labelValues(writtenFirst, 'http_server_requests_total', 'route'), [
      '/bikes/:bikeId',
      '/metrics',
      '/orders',
      '/seen',
    ]);
    assert.deepEqual(idsIn(written.text), []);
    assert.equal(
      valueOf(writtenFirst, 'http_server_requests_total', {
        route: '/bikes/:bikeId',
        status: '200',
      }),
      10,
    );
    // The three made-up paths answered 404 and are in no series: an interceptor runs for a route.
    assert.deepEqual(labelValues(writtenFirst, 'http_server_requests_total', 'status'), [
      '200',
      '204',
      '400',
      '404',
    ]);
    assert.equal(
      valueOf(writtenFirst, 'http_server_requests_total', {
        route: '/bikes/:bikeId',
        status: '404',
      }),
      1,
    );
    assert.deepEqual(namingBreaks(writtenFirst), [
      'nodejs_active_handles_total: gauge',
      'nodejs_active_requests_total: gauge',
      'nodejs_active_resources_total: gauge',
      'nodejs_eventloop_utilization_histogram: histogram without a base unit',
    ]);
  });

  test('[nvl-t775] Nest, the written row, series: 77 for the HTTP and the Kafka handlers, none for the queue, the cron job, the database and the cache; the same mix again adds none', () => {
    assert.deepEqual(seriesCounts(writtenFirst, isOwn), {
      http_server_request_duration_seconds: 56,
      http_server_requests_total: 6,
      kafka_message_duration_seconds: 14,
      kafka_messages_consumed_total: 1,
    });
    assert.equal(seriesOf(writtenFirst, isOwn).length, 77);
    assert.deepEqual(seriesOf(writtenSecond, isOwn), seriesOf(writtenFirst, isOwn));
    assert.doesNotMatch(written.text, /queue|job|cron|schedul|sql|query|cache|typeorm|redis/i);
    const runtime = seriesOf(writtenFirst, isRuntime).length;
    assert.ok(runtime >= 90 && runtime <= 130, String(runtime));
  });

  test(
    '[nvl-t776] Nest with @nestjs/observe: no route serves metrics (404); the agent posts batches to its collector that name the route template, the Kafka topic, the queue, the cron job and the query, with no metric code',
    async () => {
      assert.deepEqual(statuses.observe, MIX_STATUSES);
      const reply = await scrape(running.observe, METRICS);
      assert.equal(reply.status, 404);
      assert.deepEqual(JSON.parse(reply.text), NOT_FOUND);
      const topic = fixtures.topicOf('nest-observe');
      interface Snapshot {
        readonly p: string;
        readonly op: string;
        readonly a?: { readonly ou?: string };
        readonly t?: readonly Span[];
      }
      interface Job {
        readonly q: string;
        readonly n: string;
        readonly t?: readonly Span[];
      }
      const snapshots = (): Snapshot[] =>
        collector.batches.flatMap((b) => (b.body['snapshots'] ?? []) as Snapshot[]);
      const jobs = (): Job[] => collector.batches.flatMap((b) => (b.body['jobs'] ?? []) as Job[]);
      const operations = (): string[] => [
        ...new Set([
          ...snapshots().map((s) => `${s.p} ${s.op}`),
          ...jobs().map((j) => `job ${j.q} ${j.n}`),
        ]),
      ];
      const expected = [
        'KAFKA ' + topic,
        'http /bikes/:bikeId',
        'http /orders',
        'http /seen',
        'job cron BikesService.count',
        'job orders.send-receipt send',
      ];
      // The agent sends every five seconds.
      await until(
        () => Promise.resolve(operations()),
        (seen) => expected.every((e) => seen.includes(e)),
        30_000,
      );
      assert.deepEqual(
        operations()
          .filter((o) => o !== 'http /metrics')
          .sort(),
        expected,
      );
      const first = collector.batches[0];
      assert.deepEqual(
        { path: first?.path, contentType: first?.contentType, encoding: first?.encoding },
        { path: '/applications/telemetry', contentType: 'application/json', encoding: 'gzip' },
      );
      // The query and the cache call (`get` of the cache manager, whose class has no name) are
      // spans of the request or the job that made them.
      const spans = [
        ...new Set([...snapshots(), ...jobs()].flatMap((entry) => spanNames(entry.t))),
      ];
      assert.ok(spans.includes(`pg.SELECT ${fixtures.schema}.bikes`), spans.join());
      assert.ok(spans.includes('BikesService.find'), spans.join());
      assert.ok(spans.includes('Object.get'), spans.join());
      // A batch is a list of requests, not of series: each carries its own address.
      const addresses = snapshots().map((s) => s.a?.ou);
      assert.ok(addresses.includes('/bikes/410001'), addresses.join());
    },
    TEST_TIMEOUT_MS,
  );
});
