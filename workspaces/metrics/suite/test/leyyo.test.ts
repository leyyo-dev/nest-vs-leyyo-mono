// nvl-33, the Leyyo rows (`ly-postgres`, `ly-kafka-test`, `ly-redis`; skipped without them). The
// shop imports `@leyyo/app-infra` and names no metric; the suite runs the request mix twice and
// scrapes `/infra/metrics` with the token after each round, as Prometheus would.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { runName, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';
import {
  isRuntime,
  labelNames,
  labelValues,
  namingBreaks,
  ownFamilies,
  parseExposition,
  seriesCounts,
  seriesOf,
  valueOf,
  type Scrape,
} from './exposition.ts';
import { Fixtures, idsIn, IS_SERVER_MISSING, runMix, scrape } from './fixtures.ts';

const TOKEN = 'Foobar123!!';
const METRICS = '/infra/metrics';
const SETUP_TIMEOUT_MS = 150_000;
const TEST_TIMEOUT_MS = 90_000;
/** The consumer group Leyyo names after the service and the listener's purpose. */
const GROUP = 'nest-vs-leyyo-metrics-leyyo.stock';
const SERVICE = 'nest-vs-leyyo-metrics-leyyo';

const fixtures = new Fixtures(runName());
const isOwn = (name: string): boolean => !isRuntime(name);
let app: ShopApp;
let statuses: number[];
let firstText: string;
let first: Scrape;
let second: Scrape;

describe.skipIf(IS_SERVER_MISSING)('leyyo', () => {
  beforeAll(async () => {
    await fixtures.create();
    app = await apps.start(
      'leyyo',
      'main',
      fixtures.envOf('leyyo', { INFRA_METRICS_TOKEN: TOKEN, DEPLOY_ENV: 'production' }),
    );
    statuses = await runMix(app);
    // A readiness report reads the consumer lag and the waiting jobs; one scrape before the
    // first, so the series of the scrape itself are in both.
    await scrape(app, '/infra/ready', TOKEN);
    await scrape(app, METRICS, TOKEN);
    firstText = (await scrape(app, METRICS, TOKEN)).text;
    first = parseExposition(firstText);
    await runMix(app);
    await scrape(app, '/infra/ready', TOKEN);
    second = parseExposition((await scrape(app, METRICS, TOKEN)).text);
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await app.stop();
    await fixtures.drop([GROUP]);
  });

  test('[nvl-t762] Leyyo, no metric code: after the mix the server, the broker, the queue, the database, the cache and the scheduler each filled their families, next to the one gauge of @leyyo/core for deferred work', () => {
    assert.deepEqual(
      statuses,
      [200, 200, 200, 200, 200, 200, 200, 200, 200, 200, 404, 422, 404, 404, 404, 204, 204, 204],
    );
    assert.deepEqual(ownFamilies(first), [
      'background_work_pending gauge',
      'broker_consumer_lag_messages gauge',
      'broker_message_duration_seconds histogram',
      'broker_messages_consumed_total counter',
      'broker_messages_published_total counter',
      'cache_operation_duration_seconds histogram',
      'cache_requests_total counter',
      'http_server_request_duration_seconds histogram',
      'http_server_requests_total counter',
      'queue_job_duration_seconds histogram',
      'queue_jobs_added_total counter',
      'queue_jobs_processed_total counter',
      'queue_jobs_waiting gauge',
      'scheduler_run_duration_seconds histogram',
      'scheduler_run_errors_total counter',
      'scheduler_runs_total counter',
      'sql_queries_total counter',
      'sql_query_duration_seconds histogram',
    ]);
    // What the mix did, read from the counters: 3 orders published, consumed and run as jobs,
    // 5 cache misses that asked the database and 5 hits, the bike the shop does not have.
    const topic = fixtures.topicOf('leyyo');
    const queue = 'orders.send-receipt';
    assert.equal(valueOf(first, 'broker_messages_published_total', { topic }), 3);
    assert.equal(valueOf(first, 'broker_messages_consumed_total', { topic, result: 'ok' }), 3);
    assert.equal(valueOf(first, 'broker_message_duration_seconds_count', { topic }), 3);
    assert.equal(valueOf(first, 'queue_jobs_added_total', { queue }), 3);
    assert.equal(valueOf(first, 'queue_jobs_processed_total', { queue, result: 'completed' }), 3);
    assert.equal(valueOf(first, 'cache_requests_total', { op: 'get', result: 'hit' }), 5);
    assert.equal(valueOf(first, 'cache_requests_total', { op: 'get', result: 'miss' }), 6);
    assert.equal(valueOf(first, 'cache_requests_total', { op: 'set', result: 'ok' }), 5);
    const runs = valueOf(first, 'scheduler_runs_total', { status: 'success' }) ?? 0;
    assert.ok(runs >= 2, String(runs));
    // Every statement is counted: the 6 reads the cache missed and one count per run of the job.
    const queries = valueOf(first, 'sql_queries_total', { result: 'ok' }) ?? 0;
    assert.ok(
      queries >= 6 + runs && queries <= 6 + runs + 1,
      `${String(queries)} of ${String(runs)}`,
    );
    assert.equal(
      valueOf(first, 'http_server_requests_total', { route: '/bikes/:bikeId', status: '200' }),
      10,
    );
    // `background_work_pending` is `@leyyo/core`'s own: the work handed to `backgroundWork.defer`
    // that has not settled. It is created at the first deferred work, which since `@leyyo/queue`
    // 2.0.70 is the start of the outbox relays (`@leyyo/outbox`) at the start of the service. No
    // code of the shop defers work, so it reads 0 after each round of the mix.
    assert.match(
      firstText,
      /^# HELP background_work_pending Work handed to backgroundWork\.defer \(asl\.defer\) that has not settled yet$/m,
    );
    const pending = { env: 'production', service: SERVICE };
    for (const round of [first, second]) {
      assert.deepEqual(round.get('background_work_pending')?.samples, [
        { name: 'background_work_pending', labels: pending, value: 0 },
      ]);
    }
  });

  test("[nvl-t763] Leyyo, names: every counter of the shop ends in _total and every histogram in _seconds; the three gauges that end in _total and the histogram of a ratio are the Prometheus client's own, the same four as on NestJS", () => {
    // Since `@leyyo/app-infra` 2.0.31 the client is `@prometheus-io/client`, as under the
    // community module of the NestJS row (nvl-t772); on prom-client the histogram was not there.
    assert.deepEqual(namingBreaks(first), [
      'nodejs_active_handles_total: gauge',
      'nodejs_active_requests_total: gauge',
      'nodejs_active_resources_total: gauge',
      'nodejs_eventloop_utilization_histogram: histogram without a base unit',
    ]);
    assert.deepEqual(
      namingBreaks(first).filter((line) => isOwn(line.split(':')[0] ?? '')),
      [],
    );
  });

  test('[nvl-t764] Leyyo, labels: service and env on every series, the label names of each family, and no id of the mix in any label value', () => {
    const samples = [...first.values()].flatMap((f) => f.samples);
    assert.ok(samples.length > 0);
    assert.deepEqual(
      samples.filter((s) => s.labels['service'] !== SERVICE || s.labels['env'] !== 'production'),
      [],
    );
    const names = Object.fromEntries(
      [...first.keys()].filter(isOwn).map((family) => [
        family,
        labelNames(first, family)
          .filter((l) => l !== 'service' && l !== 'env')
          .join(),
      ]),
    );
    assert.deepEqual(names, {
      background_work_pending: '',
      broker_consumer_lag_messages: 'connection,group',
      broker_message_duration_seconds: 'connection,topic',
      broker_messages_consumed_total: 'connection,result,topic',
      broker_messages_published_total: 'connection,topic',
      cache_operation_duration_seconds: 'connection,op',
      cache_requests_total: 'connection,op,result',
      http_server_request_duration_seconds: 'method,route',
      http_server_requests_total: 'method,route,status',
      queue_job_duration_seconds: 'connection,queue',
      queue_jobs_added_total: 'connection,queue',
      queue_jobs_processed_total: 'connection,queue,result',
      queue_jobs_waiting: 'connection,queue',
      scheduler_run_duration_seconds: 'job',
      scheduler_run_errors_total: '',
      scheduler_runs_total: 'job,status',
      sql_queries_total: 'connection,result',
      sql_query_duration_seconds: 'connection',
    });
    // Six different bike ids, an id that is no number and three made-up paths were asked for.
    assert.deepEqual(labelValues(first, 'http_server_requests_total', 'route'), [
      '',
      '/bikes/:bikeId',
      '/infra/metrics',
      '/infra/ready',
      '/orders',
      '/seen',
    ]);
    assert.deepEqual(idsIn(firstText), []);
    assert.deepEqual(labelValues(first, 'scheduler_runs_total', 'job'), ['StockCountScheduler']);
    assert.deepEqual(labelValues(first, 'queue_jobs_added_total', 'queue'), [
      'orders.send-receipt',
    ]);
  });

  test('[nvl-t765] Leyyo, series: 188 series of its own after the mix, and the same mix again adds none; the 29 process families of @prometheus-io/client next to them', () => {
    assert.deepEqual(seriesCounts(first, isOwn), {
      background_work_pending: 1,
      broker_consumer_lag_messages: 1,
      broker_message_duration_seconds: 14,
      broker_messages_consumed_total: 1,
      broker_messages_published_total: 1,
      cache_operation_duration_seconds: 28,
      cache_requests_total: 3,
      http_server_request_duration_seconds: 84,
      http_server_requests_total: 8,
      queue_job_duration_seconds: 14,
      queue_jobs_added_total: 1,
      queue_jobs_processed_total: 1,
      queue_jobs_waiting: 1,
      scheduler_run_duration_seconds: 14,
      scheduler_run_errors_total: 0,
      scheduler_runs_total: 1,
      sql_queries_total: 1,
      sql_query_duration_seconds: 14,
    });
    assert.equal(seriesOf(first, isOwn).length, 188);
    assert.deepEqual(seriesOf(second, isOwn), seriesOf(first, isOwn));
    // The process metrics of the Prometheus client come on top: 29 families, the two of the
    // event loop utilization among them (prom-client 15.1.3, under `@leyyo/app-infra` 2.0.30,
    // had 27). Their garbage collection histogram grows by the kinds of collection the process
    // has seen (9 series each), so the number of series is a range, the one of the NestJS row.
    const families = [...first.keys()].filter(isRuntime);
    assert.equal(families.length, 29);
    assert.ok(families.includes('nodejs_eventloop_utilization_summary'));
    assert.ok(families.includes('nodejs_eventloop_utilization_histogram'));
    const runtime = seriesOf(first, isRuntime).length;
    assert.ok(runtime >= 90 && runtime <= 130, String(runtime));
  });

  test(
    '[nvl-t766] Leyyo, made-up requests: 20 more made-up paths add no series; three methods outside the HTTP methods are counted in one series, method _OTHER',
    async () => {
      const before = seriesOf(parseExposition((await scrape(app, METRICS, TOKEN)).text), isOwn);
      for (let index = 0; index < 20; index += 1) {
        const reply = await app.send({ method: 'GET', path: `/made-up/${String(410100 + index)}` });
        assert.equal(reply.status, 404);
      }
      const flooded = parseExposition((await scrape(app, METRICS, TOKEN)).text);
      assert.deepEqual(seriesOf(flooded, isOwn), before);
      assert.equal(
        valueOf(flooded, 'http_server_requests_total', { route: '', status: '404' }),
        6 + 20,
      );
      for (const method of ['PURGE', 'PROPFIND', 'REPORT']) {
        const response = await fetch(`${app.url}/made-up/410200`, { method });
        assert.equal(response.status, 404);
      }
      const methods = parseExposition((await scrape(app, METRICS, TOKEN)).text);
      assert.deepEqual(labelValues(methods, 'http_server_requests_total', 'method'), [
        'GET',
        'POST',
        '_OTHER',
      ]);
      assert.equal(
        valueOf(methods, 'http_server_requests_total', {
          method: '_OTHER',
          route: '',
          status: '404',
        }),
        3,
      );
      // One counter series and the 14 of its histogram, for the three methods together.
      assert.equal(seriesOf(methods, isOwn).length, before.length + 15);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t767] Leyyo, the gauges of the readiness report: the report reads lag 0 and waiting 0, and the two gauges carry that 0 for the consumer group and for the queue',
    async () => {
      const report = JSON.parse((await scrape(app, '/infra/ready', TOKEN)).text) as {
        components: Record<
          string,
          { details: Record<string, { lag?: number; waiting?: number }[]> }
        >;
      };
      assert.equal(report.components['broker-main']?.details['consumers']?.[0]?.lag, 0);
      assert.equal(report.components['queue-main']?.details['workers']?.[0]?.waiting, 0);
      const text = (await scrape(app, METRICS, TOKEN)).text;
      assert.match(text, /# TYPE broker_consumer_lag_messages gauge/);
      assert.match(text, /# TYPE queue_jobs_waiting gauge/);
      const after = parseExposition(text);
      const labels = { connection: 'main', env: 'production', service: SERVICE };
      assert.deepEqual(after.get('broker_consumer_lag_messages')?.samples, [
        { name: 'broker_consumer_lag_messages', labels: { ...labels, group: GROUP }, value: 0 },
      ]);
      assert.deepEqual(after.get('queue_jobs_waiting')?.samples, [
        {
          name: 'queue_jobs_waiting',
          labels: { ...labels, queue: 'orders.send-receipt' },
          value: 0,
        },
      ]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t768] Leyyo, the token: /infra/metrics refuses a call without it and one with another token (401), and answers the text format with it',
    async () => {
      const none = await scrape(app, METRICS);
      assert.equal(none.status, 401);
      assert.equal(none.challenge, 'Bearer');
      assert.deepEqual(
        { ...(JSON.parse(none.text) as Record<string, unknown>), time: 0, correlation: '' },
        {
          name: 'leyyo.infra.MetricsUnauthorizedError',
          message: 'The metrics require valid credentials',
          params: {},
          status: 401,
          time: 0,
          correlation: '',
        },
      );
      const wrong = await scrape(app, METRICS, 'Foobar123');
      assert.equal(wrong.status, 401);
      assert.doesNotMatch(wrong.text, /http_server_requests_total/);
      const given = await scrape(app, METRICS, TOKEN);
      assert.equal(given.status, 200);
      assert.equal(given.contentType, 'text/plain; version=0.0.4; charset=utf-8');
      // The refused scrapes are counted too, under the route of the metrics.
      assert.equal(
        valueOf(parseExposition(given.text), 'http_server_requests_total', {
          route: METRICS,
          status: '401',
        }),
        2,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t769] Leyyo without a token: closed for every caller in production (401), open in development; without @leyyo/app-infra no route serves metrics (404)',
    async () => {
      const closed = await apps.start(
        'leyyo',
        'main',
        fixtures.envOf('leyyo-closed', { DEPLOY_ENV: 'production' }),
      );
      try {
        assert.equal((await scrape(closed, METRICS)).status, 401);
        assert.equal((await scrape(closed, METRICS, TOKEN)).status, 401);
      } finally {
        await closed.stop();
      }
      const open = await apps.start(
        'leyyo',
        'main',
        fixtures.envOf('leyyo-open', { DEPLOY_ENV: 'development' }),
      );
      try {
        const reply = await scrape(open, METRICS);
        assert.equal(reply.status, 200);
        assert.match(reply.text, /# TYPE process_cpu_seconds_total counter/);
      } finally {
        await open.stop();
      }
      const bare = await apps.start(
        'leyyo',
        'bare.main',
        fixtures.envOf('leyyo-bare', { DEPLOY_ENV: 'production' }),
      );
      try {
        assert.equal((await scrape(bare, METRICS, TOKEN)).status, 404);
        assert.equal((await bare.send({ method: 'GET', path: '/seen' })).status, 200);
      } finally {
        await bare.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );
});
