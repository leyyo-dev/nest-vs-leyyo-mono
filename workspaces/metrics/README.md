# Prometheus metrics out of the box

What a Prometheus scrape finds in a service nobody wrote a metric for, on NestJS 12 and on Leyyo
(nvl-33). Both applications run the same shop: two HTTP routes, a Kafka consumer, a queue job on
BullMQ, the bikes in PostgreSQL behind a Redis cache, and a cron job every two seconds. The suite
sends both the same request mix and scrapes them over HTTP as Prometheus would, parsing the text
exposition format (`suite/test/exposition.ts`; no Prometheus server runs). It asserts which metric
families filled with no developer code, their names and labels, the number of series, who may
scrape, and what the developer wrote for the rest.

```sh
export SQL_POSTGRES_HOST=127.0.0.1 SQL_POSTGRES_PORT=35432 SQL_POSTGRES_DATABASE=leyyo_test
export SQL_POSTGRES_USER=... SQL_POSTGRES_PASSWORD=...
export BROKER_KAFKA_BROKERS=localhost:39095 CACHE_REDIS_URL=... QUEUE_BULLMQ_URL=...
npm test -w @leyyo/nest-vs-leyyo-metrics
```

It needs the containers `ly-postgres`, `ly-kafka-test` and `ly-redis` of the leyyo catalog; without
one of their keys every test is skipped. The suite does not touch the containers. Each test file
has a run name of its own: a schema `nvl_metrics_{run}` with five bikes, the topics
`nvl-metrics-{run}-{application}.order-placed`, and the prefix `nvl-metrics-{run}-{application}` of
the cache keys and of the BullMQ keys. At its end it drops the schema, deletes the topics and the
consumer groups and removes the Redis keys of its prefix. No credential is in the repository; the
only token is the test value `Foobar123!!`.

Tested (2026-12-10, macOS): Node.js 24.22.1, TypeScript 6.0.3, PostgreSQL 16, Apache Kafka 4.1.0,
Redis; `@nestjs/core`, `@nestjs/common` and `@nestjs/microservices` 12.6.3 on Express with kafkajs
2.2.4, `@nestjs/bullmq` 12.0.2 with bullmq 6.7.12, `@nestjs/cache-manager` 12.0.5 with
cache-manager 7.2.9, keyv 5.6.0 and `@keyv/redis` 5.1.6, `@nestjs/schedule` 12.0.4,
`@nestjs/typeorm` 12.0.3 with TypeORM 1.1.4 and pg 8.23.1, `@willsoto/nestjs-prometheus` 7.0.0
with `@prometheus-io/client` 0.16.1, `@nestjs/observe` 0.3.30; `@leyyo/core` 2.0.168,
`@leyyo/server` 2.0.78 on `@leyyo/server-node` 2.0.23, `@leyyo/app-infra` 2.0.32
(`@prometheus-io/client` 0.16.1), `@leyyo/broker` 2.0.68 with `@leyyo/broker-kafka` 2.0.37,
`@leyyo/queue` 2.0.70 (with `@leyyo/outbox` 2.0.2 under it) with `@leyyo/queue-bullmq` 2.0.41 on
`@leyyo/cache-ioredis` 2.0.23, `@leyyo/cache` 2.0.32 with `@leyyo/cache-redis` 2.0.22,
`@leyyo/sql` 2.0.38 with `@leyyo/sql-postgres` 2.0.31, `@leyyo/scheduler` 2.0.58 with
`@leyyo/scheduler-croner` 2.0.22. Run again on 2026-12-11 with `@leyyo/core` 2.0.194,
`@leyyo/server` 2.0.96 and `@leyyo/scheduler` 2.0.62: the series and the families are the same
(nvl-t762 to nvl-t769); the shop of Leyyo needed four lines more to start (finding 7).

## The rows

| Row                        | Entry point           | What it is                                                                                                            |
| -------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------- |
| NestJS, as documented      | `nest` `main`         | the shop, each part as its chapter of the documentation sets it up                                                    |
| NestJS, module registered  | `nest` `prom.main`    | plus `PrometheusModule.register()` of `@willsoto/nestjs-prometheus`, as its README registers it (community)           |
| NestJS, written            | `nest` `written.main` | plus what a developer writes on that module: four metrics, an interceptor, a token guard (community)                  |
| NestJS, `@nestjs/observe`  | `nest` `observe.main` | plus the agent of NestJS Observe, wired as its quick start (`ObserveModule.forRoot`, `instrument: ObserveInstrument`) |
| Leyyo                      | `leyyo` `main`        | the shop plus `import '@leyyo/app-infra'`, with `INFRA_METRICS_TOKEN`                                                 |
| Leyyo, without the package | `leyyo` `bare.main`   | the shop alone                                                                                                        |

**What the NestJS documentation points to.** NestJS has no metrics of its own and its
documentation has no Prometheus chapter (looked up 2026-12-03 in the sources of docs.nestjs.com,
`nestjs/docs.nestjs.com`). "Prometheus" is named in one place, the "Deployment" page, in a list of
monitoring tools to use. The "Observability" section is about NestJS Observe, the hosted APM of the
NestJS team, with its SDK `@nestjs/observe`, and about OpenTelemetry; its "custom metrics" are
counters, gauges and summaries sent to that dashboard. `@willsoto/nestjs-prometheus` is the
community package for a `/metrics` endpoint.

**`@nestjs/observe` exists for NestJS 12** (looked up on the npm registry, 2026-12-03: version
0.3.30, its registry entry last changed 2026-12-02, peers `@nestjs/core` and `@nestjs/common` `^11.0.0 || ^12.0.0`). It
is not a Prometheus exporter: its build does not mention Prometheus and it serves no route. The agent
records requests, jobs and their spans and posts them to a collector, `https://observe-api.nestjs.com`
by default, which needs the key pair of an account (`OBSERVE_APP_KEY`, `OBSERVE_APP_SECRET`). The
suite does not set them; it points the agent at a collector of its own on 127.0.0.1
(`OBSERVE_ENDPOINT`, `suite/test/fake-collector.ts`) and reads what arrives, so nothing leaves the
machine.

**The request mix** (`runMix` of `suite/test/fixtures.ts`), the same for every row: each of the
five bikes twice (`GET /bikes/410001` … `/bikes/410005`; the first read misses the cache and asks
the database), a bike the shop does not have (`/bikes/410999`, 404), an id that is no number
(`/bikes/not-a-number`; 400 on NestJS, 422 on Leyyo), three made-up paths (`/nope/410001`,
`/nope/410002`, `/wp-login.php`, 404) and three `POST /orders` (204; each publishes an event on
Kafka, which the application consumes itself, and adds a job to the queue). The mix then waits
until the three events and the three jobs were handled and the cron job ran twice.

## The headline

| Row                       | Metric code written                                            | `GET /metrics`                | Families of the shop that filled                                                                             | Series of the shop | Process series | Who may scrape                                         | Tests              |
| ------------------------- | -------------------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------ | -------------- | ------------------------------------------------------ | ------------------ |
| NestJS, as documented     | none                                                           | 404                           | none                                                                                                         | 0                  | 0              | nobody: no route                                       | nvl-t770           |
| NestJS, module registered | 4 lines                                                        | 200                           | none                                                                                                         | 0                  | 109            | anyone                                                 | nvl-t771, nvl-t772 |
| NestJS, written           | 114 lines, 4 new files                                         | 200 with the token            | 4: the HTTP handlers and the Kafka handlers                                                                  | 77                 | 109            | the holder of the token the developer's guard checks   | nvl-t773 to t775   |
| NestJS, `@nestjs/observe` | 11 lines, 1 new file                                           | 404                           | no series; batches to a collector that name all six parts                                                    | none               | none           | nobody: the agent pushes to its collector              | nvl-t776           |
| Leyyo                     | 1 line (`import '@leyyo/app-infra'`) and `INFRA_METRICS_TOKEN` | `/infra/metrics`, 200 with it | 18: the server, the broker, the queue, SQL, the cache, the jobs, and one gauge of the core for deferred work | 188                | 118            | the holder of `INFRA_METRICS_TOKEN`; closed without it | nvl-t762 to t769   |
| Leyyo, without the import | none                                                           | 404                           | none                                                                                                         | 0                  | 0              | nobody: no route                                       | nvl-t769           |

The lines are counted against the row's plain entry (`nest` `main`, 4 lines; `leyyo` `bare.main`,
3 lines), without blanks and comments; "Code counted" has the files. The process series are the
default metrics of the Prometheus client (`process_*`, `nodejs_*`), the same client on both sides
since `@leyyo/app-infra` 2.0.31; their number moves with the kinds of garbage collection a process
has seen (9 series each: the NestJS process had seen two kinds, the Leyyo process three, in every
run measured), so the suite asserts the same range for both (90 to 130) and the exact number only
for the shop's own series. On `@leyyo/app-infra` 2.0.30 (prom-client 15.1.3) the Leyyo row had 84
to 93.

## Part by part

What a scrape (or, for `@nestjs/observe`, a batch) holds for each part of the mix after it ran.
"—" is nothing at all.

| Part                | NestJS as documented, and with the module registered | NestJS, written                                                                                         | NestJS, `@nestjs/observe` (a batch, not a scrape)           | Leyyo, no metric code                                                                                                                                                                                                                             |
| ------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HTTP routes         | —                                                    | `http_server_requests_total{method,route,status}`, `http_server_request_duration_seconds{method,route}` | a request `http /bikes/:bikeId` with its status and address | `http_server_requests_total{method,route,status}`, `http_server_request_duration_seconds{method,route}`                                                                                                                                           |
| Kafka consumer      | —                                                    | `kafka_messages_consumed_total{topic,result}`, `kafka_message_duration_seconds{topic}`                  | a request `KAFKA {topic}`                                   | `broker_messages_published_total{connection,topic}`, `broker_messages_consumed_total{connection,topic,result}`, `broker_message_duration_seconds{connection,topic}`; `broker_consumer_lag_messages{connection,group}`, 0 after a readiness report |
| Queue job           | —                                                    | — (not written)                                                                                         | a job `orders.send-receipt send`                            | `queue_jobs_added_total{connection,queue}`, `queue_jobs_processed_total{connection,queue,result}`, `queue_job_duration_seconds{connection,queue}`; `queue_jobs_waiting{connection,queue}`, 0 after a readiness report                             |
| Database connection | —                                                    | — (not written)                                                                                         | a span `pg SELECT {schema}.bikes` under its request or job  | `sql_queries_total{connection,result}`, `sql_query_duration_seconds{connection}`                                                                                                                                                                  |
| Cache               | —                                                    | — (not written)                                                                                         | a span `Object.get` (the cache manager) under its request   | `cache_requests_total{connection,op,result}`, `cache_operation_duration_seconds{connection,op}`                                                                                                                                                   |
| Cron job            | —                                                    | — (not written)                                                                                         | a job `cron BikesService.count`                             | `scheduler_runs_total{job,status}`, `scheduler_run_duration_seconds{job}`; `scheduler_run_errors_total` declared, no sample (no run failed)                                                                                                       |
| The process         | — / 29 families of `@prometheus-io/client` 0.16.1    | the same 29                                                                                             | runtime samples, by its README (not asserted)               | the same 29 (27 of prom-client 15.1.3 up to `@leyyo/app-infra` 2.0.30)                                                                                                                                                                            |

No part of the mix is without metrics on both sides: Leyyo fills every one, and on NestJS every one
is empty until code is written or `@nestjs/observe` is wired. Next to the parts the Leyyo scrape
holds one family that belongs to none of them, `background_work_pending` of `@leyyo/core` (the
work deferred after an answer that has not settled yet; 0 here, no code of the shop defers work).

### Leyyo

- **Families** (nvl-t762). After the mix the scrape holds 18 families of the shop, each created at
  its first use: `http_server_*` by `@leyyo/server`, `broker_*` by `@leyyo/broker`, `queue_*` by
  `@leyyo/queue`, `sql_*` by `@leyyo/sql`, `cache_*` by `@leyyo/cache`, `scheduler_*` by
  `@leyyo/scheduler`: 17 for the six parts of the shop. The eighteenth is the gauge
  `background_work_pending` of `@leyyo/core` ("Work handed to backgroundWork.defer (asl.defer)
  that has not settled yet", its `# HELP` line), the count `/infra/info` answers as
  `backgroundWorkPending`; the READMEs of `@leyyo/core` and of `@leyyo/app-infra` name it. It is
  created at the first deferred work, which since `@leyyo/queue` 2.0.70 is the start of the outbox
  relays of `@leyyo/outbox` at the start of the service, so it is in the first scrape; up to
  `@leyyo/queue` 2.0.67 the two rounds of the mix ended before any work was deferred and the
  scrape held 17 families. Its value was 0 after each round: no code of the shop defers work.
  The counters read what the mix did: 3 messages published and 3 consumed (`result="ok"`), 3 jobs
  added and 3 processed (`result="completed"`), 5 cache hits, 6 misses and 5 sets, one query per
  miss and per run of the job, 10 answers `200` of `/bikes/:bikeId`.
- **Names** (nvl-t763). Every counter of the shop ends in `_total`, every histogram in `_seconds`,
  no name carries another unit. The only names off the practice are four of the Prometheus client
  itself: three gauges that end in `_total` (`nodejs_active_handles_total`,
  `nodejs_active_requests_total`, `nodejs_active_resources_total`) and
  `nodejs_eventloop_utilization_histogram`, a histogram of a ratio without a unit in its name.
  NestJS with the community module has the same four (nvl-t772): since `@leyyo/app-infra` 2.0.31
  both run on `@prometheus-io/client`. On 2.0.30 (prom-client) Leyyo had only the three gauges.
- **Labels** (nvl-t764). Every series carries `service` (the name of the package,
  `nest-vs-leyyo-metrics-leyyo`) and `env` (`DEPLOY_ENV`). The `route` label is the template: after
  six bike ids, an id that is no number and three made-up paths its values are `/bikes/:bikeId`,
  `/orders`, `/seen`, `/infra/metrics`, `/infra/ready` and the empty string for a request no route
  took. No label value of the whole scrape holds a bike id, an order id or a made-up path. `job` is
  the class name of the scheduler, `queue` the queue's name, `topic` the topic's name, `connection`
  the name of the connection (`main`), `group` the consumer group
  (`nest-vs-leyyo-metrics-leyyo.stock`). `background_work_pending` has no label besides `service`
  and `env`.
- **Series** (nvl-t765). 188 series of the shop: 92 for HTTP (6 routes with their statuses), 31
  for the cache, 17 each for the broker and the queue, 15 each for SQL and the scheduler, 1 for
  the deferred work. A histogram is 14 series per label set (12 buckets, the sum, the count). The
  same mix a second time adds no series. Up to `@leyyo/queue` 2.0.67 the count was 187, without
  `background_work_pending`; up to `@leyyo/broker` 2.0.59 and `@leyyo/queue` 2.0.64 it was 185:
  the two gauges below had no sample. Next to them the scrape holds the 29 process families of
  `@prometheus-io/client`, `nodejs_eventloop_utilization_summary` and
  `nodejs_eventloop_utilization_histogram` among them (118 series in the runs measured).
- **Made-up requests** (nvl-t766). Twenty more made-up paths add no series; they are counted in
  the one series `route=""`, `status="404"`. A method outside the HTTP methods is counted as
  `_OTHER`: `PURGE`, `PROPFIND` and `REPORT` to a made-up path together made one series,
  `http_server_requests_total{method="_OTHER",route="",status="404",…} 3` (and the 14 of its
  histogram), since `@leyyo/server` 2.0.74; on 2.0.69 each was a `method` value of its own.
- **The gauges of the readiness report** (nvl-t767). After a readiness report that read `"lag":0`
  for the consumer and `"waiting":0` for the worker, the scrape holds
  `broker_consumer_lag_messages{connection="main",group="nest-vs-leyyo-metrics-leyyo.stock",…} 0`
  and `queue_jobs_waiting{connection="main",queue="orders.send-receipt",…} 0`, since
  `@leyyo/broker` 2.0.66 and `@leyyo/queue` 2.0.66; before, the two families were declared and
  had no sample line.
- **The token** (nvl-t768, nvl-t769). Without the token, and with another one, `/infra/metrics`
  answers `401 leyyo.infra.MetricsUnauthorizedError` with `WWW-Authenticate: Bearer` and
  `{"name":"leyyo.infra.MetricsUnauthorizedError","message":"The metrics require valid credentials","params":{},"status":401,…}`;
  (`time` and `correlation` after it; up to `@leyyo/core` 2.0.164 also
  `"services":["nest-vs-leyyo-metrics-leyyo"]`, which a caller outside the platform no longer
  gets);
  with it, `200` and `text/plain; version=0.0.4; charset=utf-8`. With no `INFRA_METRICS_TOKEN` the
  endpoint is closed for every caller under `DEPLOY_ENV=production` and open under
  `DEPLOY_ENV=development`. The refused scrapes are counted like any request
  (`route="/infra/metrics"`, `status="401"`).
- **Without the import** (nvl-t769). `bare.main` serves the shop and answers 404 on
  `/infra/metrics`.

### NestJS

- **As documented** (nvl-t770). `GET /metrics` answers
  `{"message":"Cannot GET /metrics","error":"Not Found","statusCode":404}`.
- **The module registered** (nvl-t771, nvl-t772). `PrometheusModule.register()` serves `/metrics`
  to anyone, with 29 families of the process and none of the shop: the text holds no name with
  `http`, `kafka`, `queue`, `job`, `cron`, `sql`, `query` or `cache`. No series has a `service` or
  `env` label (the module has `defaultLabels` for that; not set here). Next to the three gauges
  above, `nodejs_eventloop_utilization_histogram` is a histogram of a ratio, without a unit in its
  name.
- **Written** (nvl-t773 to nvl-t775). The team's own guard answers
  `{"message":"Unauthorized","statusCode":401}` without the token. The four families it defined
  fill: the names, units and labels are whatever the team writes; written as here they match the
  practice, and the `route` label is Express's template (`request.route.path`), so no id reaches
  a label. A request no route took is in no series, since an interceptor runs for a route: the
  three made-up paths of the mix answered 404 and were not counted. 77 series, and the same mix
  again adds none. The queue job, the cron job, the queries and the cache calls have no series:
  an interceptor does not reach them.
- **`@nestjs/observe`** (nvl-t776). `GET /metrics` is 404. The agent posts gzip-compressed JSON to
  `POST {collector}/applications/telemetry` every five seconds. With no metric code the batches
  of the mix name `http /bikes/:bikeId`, `http /orders`, `http /seen`, `KAFKA {topic}`, the job
  `orders.send-receipt send` and the job `cron BikesService.count`, and under them the spans
  `BikesService.find`, `Object.get` (the cache manager) and `pg SELECT {schema}.bikes`. A batch is a
  list of requests and jobs, not of series: each entry carries its duration, its status and its
  own address (`/bikes/410001`).

## What the developer writes for the rest

| Wanted                                          | NestJS with `@willsoto/nestjs-prometheus`                                                                                                                                  | Leyyo                                                                           |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| HTTP requests by route                          | written: 2 metric providers and the HTTP half of an interceptor (`written/shop-metrics.ts`, `written/metrics.interceptor.ts`)                                              | nothing                                                                         |
| Kafka messages consumed                         | written: 2 metric providers, the other half of the interceptor, and `inheritAppConfig: true` on `connectMicroservice`                                                      | nothing                                                                         |
| A token in front of the endpoint                | written: a guard and a controller that extends the module's (`written/metrics-token.guard.ts`, `written/metrics.controller.ts`)                                            | `INFRA_METRICS_TOKEN`                                                           |
| Queue jobs, cron runs, queries, cache calls     | not written here: no interceptor reaches them, so each needs a counter and a timer in every processor, job method and call, or an instrumentation of the driver below them | nothing                                                                         |
| `service` and `env` on every series             | `defaultLabels` of `PrometheusModule.register` (by its README; not set here)                                                                                               | nothing                                                                         |
| A metric of the business (orders by channel, …) | `makeCounterProvider` and `@InjectMetric` (by its README; not written here)                                                                                                | `metrics.createCounter` of `@leyyo/app-infra` (by its README; not written here) |

While the written row was built, the interceptor registered with `APP_INTERCEPTOR` was not called
for the Kafka handlers of the hybrid application until `connectMicroservice` got
`{ inheritAppConfig: true }`: the two Kafka families were declared and stayed without a sample. The
row runs with the option; the state without it is not kept as a test.

## Code counted

Lines without blanks and comments.

| Row                       | Files                                                                        | Lines | More than the plain entry |
| ------------------------- | ---------------------------------------------------------------------------- | ----- | ------------------------- |
| The shop, NestJS          | `nest/src/shop`, `bikes`, `orders` (11 files) and `main.ts`                  | 219   |                           |
| The shop, Leyyo           | `leyyo/src/shop`, `bikes`, `orders` (18 files), `shop.ts` and `bare.main.ts` | 263   |                           |
| NestJS, module registered | `prom.main.ts`                                                               | 8     | 4                         |
| NestJS, written           | `written.main.ts` (15) and `written/` (4 files: 18, 12, 50, 23)              | 118   | 114                       |
| NestJS, `@nestjs/observe` | `observe.main.ts` (13) and `observe/observe.ts` (2)                          | 15    | 11                        |
| Leyyo                     | `main.ts`                                                                    | 4     | 1                         |

The shop itself is 44 lines longer on Leyyo: one class per file with its imports (a dispatcher and
a producer of their own, a DTO for the path parameter), and, since `@leyyo/scheduler` 2.0.62, the
four lines of `shop.ts` that state why the runs of the job may be kept in memory (finding 7). No
line of either shop names a metric.

## Where NestJS is ahead or equal

- **The process metrics are equal**: `@willsoto/nestjs-prometheus` 7.0.0 and, since 2.0.31,
  `@leyyo/app-infra` both run on `@prometheus-io/client` 0.16.1, the package of the Prometheus
  project (`prometheus/client_js`): the same 29 families, with the two event-loop-utilization
  ones, and the same four names off the practice (nvl-t763, nvl-t765, nvl-t771, nvl-t772). Up to
  `@leyyo/app-infra` 2.0.30 Leyyo ran on prom-client 15.1.3 (27 families), which npm marks
  deprecated ("prom-client has been replaced by @prometheus-io/client"); there NestJS with the
  community module was ahead.
- **Written by hand, the HTTP metrics come out the same**: the same names, the route template, no
  id in a label, a stable series count (nvl-t774, nvl-t775). The difference is the 114 lines, not
  the result.
- **Fewer series for made-up requests**: the written interceptor counts no request that no route
  took, so a scan adds nothing at all; Leyyo counts them, in one series per method and status
  (`route=""`), with every method outside the HTTP methods in the one value `_OTHER` since
  `@leyyo/server` 2.0.74 (nvl-t766). The price on the NestJS side is that those 404s are in no
  metric.
- **`@nestjs/observe` covers all six parts with 11 lines** and no metric code (nvl-t776), and holds
  more per request than a metric does: the provider methods a request went through, its query, its
  own address. It is another kind of tool: a push to a collector that needs an account of the
  hosted service (or a proxy to it), nothing a Prometheus server can scrape.
- **The job starts in production without a word**: `ScheduleModule.forRoot()` keeps its jobs in
  memory and asks for nothing; Leyyo's scheduler without a store refuses to start outside
  development and test until a reason is stated, four lines here, and then warns at every start
  (finding 7).
- **The name of the label set is the team's**: on NestJS a team picks its own metric names and
  labels for every part; on Leyyo the names of the built-in families are fixed.

Both kept as they are (decided 2026-12-26, nvl-1050, by the session that works the nvl items):

- **The made-up requests are counted on purpose.** A scan or a broken client shows up as a rise of
  `route=""`, `status="404"`, which a dashboard and an alert can see; on the NestJS side those
  requests are in no metric. The price is bounded: one series per method and status, with every
  method outside the HTTP methods in `_OTHER`, so no path a client makes up adds a series.
- **The names of the built-in families stay fixed.** A family is named after what it measures, never
  after a service (`http_server_requests_total` in every service, told apart by the `service`
  label), so one query, dashboard or alert covers every service and every library that counts it;
  a name per team would split them. A team's own metrics keep the names it picks.

## Findings against Leyyo

1. **Fixed: `broker_consumer_lag_messages` and `queue_jobs_waiting` carry a sample at 0**
   (nvl-t767), since `@leyyo/broker` 2.0.66 and `@leyyo/queue` 2.0.66. The README of
   `@leyyo/broker` says "The lag read at a check is also the gauge
   `broker_consumer_lag_messages`", that of `@leyyo/queue` "the count read at a check is also the
   gauge `queue_jobs_waiting`". On `@leyyo/broker` 2.0.59 and `@leyyo/queue` 2.0.64, after a
   readiness report that read `"lag":0` and `"waiting":0`, the scrape held only the `# HELP` and
   `# TYPE` lines of the two gauges; now it holds one sample each, with the value 0. A value above
   0 was not measured.
2. **Fixed: a method outside the HTTP methods is `_OTHER`** (nvl-t766), since `@leyyo/server`
   2.0.74. The README of `@leyyo/server` says a request no route took is counted with "an unknown
   method as `_OTHER`, so a flood of made-up paths adds no series". On 2.0.69 `PURGE`, `PROPFIND`
   and `REPORT` to a made-up path gave one series each (`method="PURGE"`, …); now the three are
   `http_server_requests_total{method="_OTHER",route="",status="404",…} 3`.
3. **Three gauges end in `_total`, and one histogram has no unit** (nvl-t763):
   `nodejs_active_handles_total`, `nodejs_active_requests_total`, `nodejs_active_resources_total`
   and, since `@leyyo/app-infra` 2.0.31, `nodejs_eventloop_utilization_histogram`: the default
   metrics of the Prometheus client that `@leyyo/app-infra` turns on
   (`INFRA_COLLECT_DEFAULT_METRICS`). The same four on NestJS with the community module
   (nvl-t772).
4. **Fixed: `@leyyo/app-infra` no longer runs on a package npm marks deprecated**, since 2.0.31:
   its dependency is `@prometheus-io/client` `^0.16.1` (0.16.1 installed, the same copy as under
   `@willsoto/nestjs-prometheus` 7.0.0), and prom-client is no longer in the installed tree
   (`npm ls prom-client`: empty). The scrape shows it: 29 process families with the two of the
   event loop utilization, where prom-client 15.1.3 had 27 (nvl-t765). On 2.0.30 it ran on
   prom-client 15.1.3, which carries the notice "prom-client has been replaced by
   @prometheus-io/client" (`npm view prom-client deprecated`, 2026-12-04). The shop's own
   families, their names, labels and series (17 and 187 on that day) did not change with the
   client (nvl-t762, nvl-t764, nvl-t765).
5. **The quick setup of the scheduler warns at start**: with `CronerProvider.create().attach()` and
   the defaults, the application logs `a drain takes longer than the force exit allows`
   (`owner: scheduler`, `needMs: 60000`, `forceExitAfterMs: 10000`). Seen in the log while writing
   the topic, not asserted; the README of `@leyyo/app-infra` describes the warning and the two keys
   to raise.
6. **`background_work_pending` is in the scrape only after the first deferred work** (nvl-t762):
   `@leyyo/core` creates the gauge when work is first handed to `backgroundWork.defer`, not when
   the metrics start. Here that is at the start of the service, since `@leyyo/queue` 2.0.70
   brings `@leyyo/outbox`, whose host defers the start of its relays; the scheduler defers work
   too, at its first heartbeat 10 seconds after the start (read in a run with a hook on
   `backgroundWork.defer`, not asserted). On `@leyyo/queue` 2.0.67 the scrapes of the suite, all
   within those 10 seconds, held no such family. A service without the queue and the scheduler
   was not measured; by the code of `@leyyo/core` 2.0.168 its scrape has no
   `background_work_pending` line until its first `asl.defer`, where the two gauges of finding 1
   now answer 0. The family is documented (the READMEs of `@leyyo/core` and `@leyyo/app-infra`),
   carries `service` and `env`, and read 0 in every scrape of the suite.
7. **Since `@leyyo/scheduler` 2.0.62 the shop as it was written does not start in production**:
   with `CronerProvider.create().attach()` and no store, both entries (`main`, `bare.main`) fail
   at the start with `leyyo.scheduler.memory-refused`, "The scheduler store main would keep its
   runs in memory in production"; before, they started and warned. The error names both ways out
   (`SchedulerRecords` of `@leyyo/scheduler-records`, or a stated reason); the sample states the
   reason (`schedulers.attachMemory('main', { memory: { reason } })`, four lines of `shop.ts`),
   and every start then writes the developer warning `leyyo.scheduler.memory.exception`. The
   NestJS shop runs its job on `@nestjs/schedule`, in memory too, and starts without a word: no
   line to write and no failed start there, and nothing that tells the reader that every pod
   runs the job. The metrics of the job are the same with the stated reason (nvl-t762).

## Not measured

- A Prometheus server: the suite scrapes and parses the text format itself.
- The hosted NestJS Observe: no account, no key pair; what its dashboard shows of the batches, its
  custom metrics and its runtime samples are not measured. The agent was only run against the
  collector of the suite on 127.0.0.1, never without `OBSERVE_ENDPOINT`.
- OpenTelemetry metrics on either side (`@leyyo/app-otel`, the OpenTelemetry SDK with a Prometheus
  exporter on NestJS).
- Metrics of the queue, the cron job, the database and the cache on the written NestJS row: said
  what they take, not written.
- A business metric on either side, and `defaultLabels` on the NestJS side: from the READMEs.
- A consumer lag or a waiting count above 0, failed jobs, retries, dead letters and failing
  queries: the mix has only successes besides the 4xx answers.
- `background_work_pending` above 0: no code of the shop calls `asl.defer`.
- More than one replica, and the cost of the metrics per request.
