# Log fields in Elasticsearch and Kibana

Which fields of a request arrive in Elasticsearch as filterable keywords, with the same names on
every hop, on NestJS 12 and on Leyyo (nvl-32). Two services on each side: the orders service
takes a checkout from a signed-in customer, reserves the bikes in the stock service over HTTP and
publishes the placed order on Kafka; the stock service answers the reservation, handles the
placed order from Kafka and counts its stock every second (a cron job). The suite sends three
checkouts (one placed, one refused with 422 by the stock service, one that fails with 500 because
the shelf of the stock service is down), ships what the two processes wrote into Elasticsearch
and asks Elasticsearch what it got: the mapping of the fields and term queries, the filters of
Kibana. Every service is built with its application's compiler settings and started from `dist/`
as a process of its own, with `NODE_ENV=production`.

```sh
npm test -w @leyyo/nest-vs-leyyo-logs
LOGS_KEEP=true npm test -w @leyyo/nest-vs-leyyo-logs   # leaves the indices and the data views
```

It needs `ly-elasticsearch` (`SEARCH_ELASTIC_NODES`), `ly-kibana` (`KIBANA_URL`) and
`ly-kafka-test` (`BROKER_KAFKA_BROKERS`); without the three variables the scenarios are skipped.

Tested (2026-12-04, macOS): Node.js 26.12.1, TypeScript 6.0.3, Elasticsearch 9.1.5, Kibana 9.1.5,
Apache Kafka in `ly-kafka-test`; `@nestjs/core` and `@nestjs/common` 12.6.3 on Express,
`@nestjs/axios` 12.0.2 (axios 1.22.0), `@nestjs/jwt` 12.0.5, `@nestjs/microservices` 12.6.3
(kafkajs 2.2.4), `@nestjs/schedule` 12.0.4, nestjs-pino 5.3.2 (pino 10.4.0, pino-http 11.0.0),
`@elastic/ecs-pino-format` 1.5.0, `@opentelemetry/auto-instrumentations-node` 0.83.1
(`@opentelemetry/instrumentation` 0.301.2, `instrumentation-pino` 0.71.0); `@leyyo/core` 2.0.165,
`@leyyo/log-ecs` 2.0.11, `@leyyo/app-otel` 2.0.18, `@leyyo/server` 2.0.75 on `@leyyo/server-node`
2.0.22, `@leyyo/http` 2.0.50 on `@leyyo/http-fetch` 2.0.27, `@leyyo/broker` 2.0.66 on
`@leyyo/broker-kafka` 2.0.35, `@leyyo/scheduler` 2.0.42 on `@leyyo/scheduler-croner` 2.0.17,
`@leyyo/security` 2.0.31 with `@leyyo/security-jwt` 2.0.19, `@leyyo/caller` 2.0.16,
`@leyyo/common-http` 2.0.67. Run again on 2026-12-11 with `@leyyo/core` 2.0.194, `@leyyo/server`
2.0.96, `@leyyo/scheduler` 2.0.62, `@leyyo/log-ecs` 2.0.12 and `@leyyo/app-otel` 2.0.20; what
changed with them is said where it is measured.

## The rows

- **NestJS, `json: true`, as documented** (`nest-json-documented`, the row that scores):
  `ConsoleLogger({ json: true })`, which the "Logger" page of the docs shows for production, and
  the log calls as that page writes them: the message first, the fields as the next argument,
  `logger.log('reserving stock', { correlationId, order })`. `ConsoleLogger` of `@nestjs/common`
  12.7.6 takes a plain object after the message as the line's `params`
  (`services/console-logger.service.js:580-607`, `structuredParams`, on by default; `flattenParams`
  puts them at the top instead, `console-logger.service.d.ts:95-105`). Run on 2026-12-25 with
  `@nestjs/core` and `@nestjs/common` 12.7.6.
- **NestJS, `json: true`, first written** (`nest-json`): the same logger, with the fields and the
  message in one object, `logger.log({ message, ...fields })`, the call of nestjs-pino. It is kept
  as the trap it shows (the object becomes the `message`), not as the result of NestJS.
  `nest/src/shop/field-log.ts` writes each call in the place of the row's logger; the entry points
  `*.documented.main.ts` switch it.
- **nestjs-pino and ECS** (a community row): nestjs-pino with `ecsFormat({ convertReqRes: true,
serviceName })` of `@elastic/ecs-pino-format`, `genReqId` reading the caller's `Correlation-Id`,
  `customProps` for the user and three `redact` paths (`nest/src/pino/pino-params.ts`). The README
  of `@elastic/ecs-pino-format` 1.5.0 names pino 6 to 8; it ran here on pino 10.
- **Leyyo**: `@leyyo/log-ecs` as its README sets it up, with the user of the call mapped to
  `user.id` (`leyyo/src/shop/log-setup.ts`, 11 lines), and `logger.setFormat('json')`.

Both sides run OpenTelemetry, since the trace and span ids of a line come from it: NestJS with
`--experimental-loader=@opentelemetry/instrumentation/hook.mjs --require
@opentelemetry/auto-instrumentations-node/register`, Leyyo with `--import
@leyyo/app-otel/register`. No collector listens; the spans are made and not sent.

On NestJS the id of the call is passed on by hand, the same code in both rows: the controller
reads `Correlation-Id`, the service sends it as a header to the stock service and as a header of
the Kafka message, and every log call of the application names it as a field (12 lines of code
mention it). The Leyyo application has no line for it.

## The shipper

`suite/test/elastic.ts` stands in the place of Filebeat with its JSON decoding: every JSON line
of a process goes into the index as it was written, in one bulk request; no field is renamed,
added or removed. Lines that are not JSON (the first lines of NestJS before `app.useLogger`) are
left out. Each row has an index of its own, `nvl-logs-{row}-fields`, made by an index template
composed of `ecs@mappings`, the component template Elasticsearch itself applies to a `logs-*-*`
data stream (strings become keywords, `message` a text, `@timestamp` a date). The Leyyo row adds
the component template `ecs.buildTemplate()` of `@leyyo/log-ecs` prints. The suite deletes the
templates, the indices, the data views, its Kafka topics and consumer groups at its end.

## What arrives in the index

| What                                         | NestJS, `json: true`                                 | nestjs-pino and ECS                                        | Leyyo                                                                       | Test               |
| -------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------ |
| Lines Elasticsearch took                     | 16 of 25: every line written with a field is refused | all 31 JSON lines; the first lines of NestJS are text      | all 44                                                                      | nvl-t783           |
| A time field for Kibana                      | no: `timestamp` is a number (`long`)                 | `@timestamp`                                               | `@timestamp`                                                                | nvl-t784, nvl-t798 |
| Correlation id                               | not in the index                                     | `req.id` (HTTP lines) and the hand-written `correlationId` | `ctx.correlationId`                                                         | nvl-t784, nvl-t785 |
| Filters for one request across both services | none                                                 | two fields joined by `or`, or `trace_id` alone             | one                                                                         | nvl-t785, nvl-t786 |
| Trace and span ids                           | none                                                 | `trace_id`, `span_id` (not the ECS names)                  | `trace.id`, `span.id`                                                       | nvl-t784, nvl-t786 |
| One trace id over HTTP and Kafka             | no id                                                | yes, all five lines                                        | yes, all four lines; since `@leyyo/app-otel` 2.0.18                         | nvl-t786, nvl-t800 |
| Route as its template                        | no                                                   | no; `req.url`, the path as it was called                   | `http.route`, with `url.path` and `http.request.method`                     | nvl-t787           |
| Status                                       | no                                                   | **`http.response.status_code` on a line of every request** | no field; inside the text `ctx.fields` of a failure                         | nvl-t788           |
| Error class                                  | `error.name`                                         | `error.type`                                               | `error.type`, the FQN                                                       | nvl-t789           |
| The 500                                      | one line per service, the causes nested              | two lines per service, no cause                            | one line per service, the causes in a text and the stack                    | nvl-t790           |
| The 422                                      | no line                                              | **a line with status and class in both services**          | no line                                                                     | nvl-t791           |
| Logger name                                  | `context`                                            | `context`; none on pino-http's lines                       | `log.logger`                                                                | nvl-t792           |
| User                                         | no                                                   | **`user.id` clear, on the last line of a request**         | `user.id` clear, on every line of the request (the mapping asks: `isClear`) | nvl-t793           |
| Service                                      | the pid                                              | `service.name`                                             | `service.name`, `service.version`, `service.environment`                    | nvl-t794           |
| The customer's address                       | clear in 7 lines (which the index refused)           | `[Redacted]` at the three paths written for it             | masked, `a***@velo.example`, by `@Pii()` on the DTO                         | nvl-t795           |
| The Kafka listener's line                    | not in the index                                     | what the handler wrote, and the trace id                   | topic, group, partition, offset, handler, correlation id                    | nvl-t796           |
| A cron run                                   | not in the index                                     | the job's line with its logger name                        | an id, a trace and the handler per run, and its outcome                     | nvl-t797           |

The line counts are of one run (the cron job adds a line a second); one of Leyyo's 44 is the
developer warning `leyyo.scheduler.memory.exception` of the stock service, new with
`@leyyo/scheduler` 2.0.62 (see "Code"). The fields the table names
are keywords, `aggregatable` in `_field_caps`; `http.response.status_code` is a `long`, and
`ctx.fields`, `ctx.params` and `ctx.causes` are texts (nvl-t784).

### The JSON logger called as documented

| What                     | NestJS, `json: true`, as documented                                                              | Test      |
| ------------------------ | ------------------------------------------------------------------------------------------------ | --------- |
| Lines Elasticsearch took | all JSON lines (25 of 25 in the run quoted): `message` is a text, the fields are `params.*`      | nvl-t1094 |
| Correlation id           | `params.correlationId`, a keyword, on the three lines the application wrote, over HTTP and Kafka | nvl-t1095 |
| A time field for Kibana  | still none: `timestamp` is a number                                                              | nvl-t1094 |
| Trace, route, service    | still none                                                                                       | nvl-t1094 |

**With the documented call the two scored gaps close**: every line is in the index, and one term
query on `params.correlationId` finds the request's lines in both services, the Kafka handler's
too (the id is still passed on and written by hand, 12 lines, as on the pino row). What stays
Leyyo's on this row is the rest of the table above: no `@timestamp`, no trace or span id, no
route, no service name, nothing of the request on NestJS's own lines, and no line for the Kafka
message or the cron run beyond what the handler writes. One more effect of the documented call:
the customer's address, clear in the application's lines, is now in the index (7 lines), where
the refused lines of the first row kept it out; the `redact` option of `ConsoleLogger` is the
one-option answer and is not measured here.

## One request across two services

The placed checkout, by the `Correlation-Id` the suite sent (nvl-t785):

- **Leyyo**: the term query `ctx.correlationId` finds four lines, every line of the request:
  `reserving stock` and the broker's `connection opened on its first use` in the orders service,
  `holding bikes back` (the HTTP handler) and `taking bikes off the shelf` (the Kafka listener)
  in the stock service. In Kibana: `ctx.correlationId : "nvl-…-ok"`.
- **nestjs-pino and ECS**: `req.id` finds the four lines written inside an HTTP request, in both
  services; the Kafka handler's line has no `req`. The field the application writes by hand,
  `correlationId`, is on its own three lines and not on pino-http's `request completed`. Both
  fields together find the five lines: `req.id : "nvl-…-ok" or correlationId : "nvl-…-ok"`.
  `trace_id` alone finds the same five lines (nvl-t786), for a reader who has the trace id of
  one of them.
- **NestJS, `json: true`, first written**: the id is in three lines the application wrote, each
  with fields, and Elasticsearch refused all three (nvl-t783). Called as documented, the term
  query `params.correlationId` finds the same three lines (nvl-t1095). The lines of the row that are in the index have no
  id, no path and no service.

## What the rows show

- **First written only: the JSON logger of NestJS and an index do not fit when the fields go into
  the message.** `logger.log({ message: 'reserving
stock', correlationId, order })` writes the object as the value of `message`:
  `{"level":"log","pid":…,"timestamp":…,"message":{"message":"reserving stock","correlationId":"…","order":{…}},"context":"OrderService"}`.
  Every other line has a text there. Elasticsearch answers 400 for 9 of the 25 lines of the run quoted here, every line
  the application wrote with a field: `failed to parse field [message] of type [match_only_text]
… Preview of field's value: '{…}' … Expected text at … but found START_OBJECT` (nvl-t783). A plain index without `ecs@mappings`
  refuses the same lines (`of type [text]`), seen by hand. What is left in the index: the lines of
  NestJS itself, of kafkajs, and the two errors.
- **The names differ per source on the pino row.** `ecsFormat` gives the ECS names to the level,
  the service, the error and the response (`http.response.status_code`); the request stays
  `req.id`, `req.url`, `req.method`, because `convertReqRes` does not reach the `req` nestjs-pino
  binds to the logger; the trace is `trace_id`, `span_id`, the names of OpenTelemetry's pino
  instrumentation, where ECS has `trace.id`, `span.id`; the logger name is `context`
  (nvl-t784). The keys of the application's own objects become fields of the index, one per key
  (`order.sku`, `reserve.quantity`, … seven here); on Leyyo they are one JSON text, `ctx.fields`,
  searchable by its words and no column (nvl-t784, nvl-t799).
- **Leyyo has no status field.** Its line of a request that failed has `"status":500` inside
  `ctx.fields`; `match_phrase` on `ctx.fields` with `status 500` finds the two lines, a term
  query cannot. A request that answered 201 or 422 leaves no line with a status at all: the
  access line of the server is off by default and was not turned on here (nvl-t788). The pino row
  has the status as a number on a line of every request, in both services.
- **The 422 is logged only on the pino row**, at `info`, as `request errored` with
  `error.type: UnprocessableEntityException` and status 422, in both services (nvl-t791). Leyyo
  and the JSON logger of NestJS write nothing for an error the client caused.
- **The 500.** Leyyo: one line at `error` in each service, with the same correlation id; the
  stock service's line has `Caused by: Error: connect ECONNREFUSED 127.0.0.1:…` in
  `error.stack_trace` and the cause in `ctx.causes`; the orders service's line has the failed
  call as its cause (`leyyo.core.InternalServerError`, with the URL and the status 500), not the
  reason, which is in the other service's line. The JSON logger of NestJS: one line per service
  with the causes nested (`error.cause.code: ECONNREFUSED`; `error.cause.name: AxiosError` with
  status 500), and nothing of the request. nestjs-pino with `ecsFormat`: two lines per service
  (the exception filter's at `error`, pino-http's `request errored` at `info`), and the cause is
  in neither: no `caused by` section in `error.stack_trace`, no `ECONNREFUSED`, no `AxiosError`
  (nvl-t790). `workspaces/trace` measured nestjs-pino without `ecsFormat`, where the causes are in
  the stack (nvl-t496).
- **The user.** On the pino row `customProps` puts `user.id: ada-customer` on the line pino-http
  writes at the end of a request; the application's own line of the same request has no user,
  since the logger of the request was made before the guard ran. On Leyyo `user.id` is on all
  five lines of the orders service's requests, clear: `caller.tokens.userId` is personal data and
  is written `[Redacted]` unless the mapping asks for it (`read(caller.tokens.userId, { isClear:
true })`, since `@leyyo/core` 2.0.176); the same value anywhere else on a line stays masked
  (nvl-t793, run again on 2026-12-10 with `@leyyo/core` 2.0.176 and `@leyyo/log-ecs` 2.0.12). No row has the user in
  the stock service: the orders service does not send the customer's token on (nvl-t800).
- **Personal data.** Leyyo masks the address in all eight lines that carry it, from `@Pii()` on
  the three DTOs, and writes no header of the request. On the pino row pino-http binds the
  request with its headers to every line, the `Authorization` header with the customer's token
  included; three `redact` paths cover the token and the two objects the application logs, and a
  fourth object logged under another name would be clear (nvl-t795).
- **The trace.** On NestJS one `trace_id` covers the request in both services and the Kafka
  handler. On Leyyo one `trace.id` covers them too: the stock service's HTTP handler and its
  Kafka listener continue the trace of the request (nvl-t786), and the orders service sends one
  `traceparent` value, as W3C Trace Context has it (nvl-t800). Until `@leyyo/app-otel` 2.0.17
  the header carried two values joined by a comma, which the stock service could not read, and
  its HTTP handler was in a trace of its own.
- **Kafka and cron lines.** Leyyo's line of the listener has `messaging.destination.name`,
  `messaging.consumer.group.name`, the partition, the offset, `code.function.name` and
  `ctx.kind: event`; a cron run has `ctx.kind: cron`, an id and a trace of its own, and the
  scheduler writes `run finished` with the job, the status and the duration (nvl-t796, nvl-t797).
  On NestJS these lines have what the handler wrote.

## The lines

The same line of the orders service, `reserving stock` (the host name shortened):

```text
NestJS, json: true (refused by the index)
{"level":"log","pid":33615,"timestamp":…,
 "message":{"message":"reserving stock","correlationId":"nvl-jaauptka-ok",
  "order":{"orderId":"o-1001","sku":"bike-7","quantity":1,"email":"ada@velo.example"}},
 "context":"OrderService"}

nestjs-pino and ECS
{"log.level":"info","@timestamp":"2026-12-03T20:16:20.740Z","process.pid":33680,"host.hostname":"…",
 "ecs.version":"8.10.0","service.name":"orders-service","event.dataset":"orders-service",
 "req":{"id":"nvl-jaauptka-ok","method":"POST","url":"/orders/o-1001/checkout","query":{},
  "params":{"splat":["orders","o-1001","checkout"]},
  "headers":{…,"authorization":"[Redacted]","correlation-id":"nvl-jaauptka-ok",…},
  "remoteAddress":"127.0.0.1","remotePort":58200},
 "trace_id":"2da4e2436e4b22aa589a8fcf85356b6a","span_id":"f27b9a89d4a72309","trace_flags":"01",
 "context":"OrderService","message":"reserving stock","correlationId":"nvl-jaauptka-ok",
 "order":{"orderId":"o-1001","sku":"bike-7","quantity":1,"email":"[Redacted]"}}

Leyyo
{"@timestamp":"2026-12-03T20:16:00.471Z","log":{"level":"info","logger":"OrderService"},
 "message":"reserving stock","ecs":{"version":"8.11.0"},
 "service":{"name":"orders-service","version":"1.0.0","environment":"production"},
 "host":{"hostname":"…"},"process":{"pid":33572,"thread":{"id":2}},
 "trace":{"id":"74d45176d888bd9901a9093c0499a239"},"span":{"id":"2c4f1fdc66be2185"},
 "ctx":{"kind":"http","correlationId":"nvl-jaauptka-ok",
  "fields":"{\"order\":{\"orderId\":\"o-1001\",\"sku\":\"bike-7\",\"quantity\":1,\"email\":\"a***@velo.example\"}}"},
 "code":{"function":{"name":"OrdersController.checkout"}},
 "http":{"request":{"method":"POST"},"route":"/orders/:orderId/checkout"},
 "url":{"path":"/orders/o-1001/checkout"},"user":{"id":"ada-customer"}}
```

Leyyo's line of the Kafka listener, in the stock service:

```text
{"@timestamp":"2026-12-03T20:16:04.034Z","log":{"level":"info","logger":"OrderPlacedListener"},
 "message":"taking bikes off the shelf",…,"service":{"name":"stock-service",…},
 "trace":{"id":"74d45176d888bd9901a9093c0499a239"},"span":{"id":"1249cc331a37db16"},
 "ctx":{"kind":"event","correlationId":"nvl-jaauptka-ok","fields":"{\"order\":{…}}"},
 "code":{"function":{"name":"OrderPlacedListener.placed"}},
 "messaging":{"system":"kafka","destination":{"name":"nvl-logs-jaauptka-leyyo.order-placed","partition":{"id":1}},
  "consumer":{"group":{"name":"stock-service.shelf"}},"kafka":{"offset":"0"}}}
```

The 500 in the stock service on Leyyo (the stack shortened):

```text
{"@timestamp":"2026-12-03T20:16:00.835Z","log":{"level":"error","logger":"StockController"},
 "message":"handler failed",…,
 "error":{"type":"velo.shop.ShelfUnavailableError","message":"The shelf is unavailable",
  "stack_trace":"ShelfUnavailableError: The shelf is unavailable\n    at ShelfStore.lookUp (…)\n    at async StockController.reserve (…)\n    …\nCaused by: Error: connect ECONNREFUSED 127.0.0.1:57903"},
 "ctx":{"causes":"[{\"name\":\"Error\",\"message\":\"connect ECONNREFUSED 127.0.0.1:57903\",\"fields\":{\"code\":\"ECONNREFUSED\",\"errno\":-61,\"syscall\":\"connect\",\"address\":\"127.0.0.1\",\"port\":57903}}]",
  "params":"{\"sku\":\"bike-broken\"}","kind":"http","correlationId":"nvl-jaauptka-500",
  "fields":"{\"context\":\"http\",\"target\":\"StockController.reserve\",\"status\":500}"},
 "trace":{"id":"c376ad9dacea3e61fbb06fecd091d502"},"span":{"id":"f5e4efc767eaf48e"},
 "code":{"function":{"name":"StockController.reserve"}},
 "http":{"request":{"method":"POST"},"route":"/stock/reservations"},"url":{"path":"/stock/reservations"}}
```

and the two lines of the orders service on the pino row (`req` and the stack shortened):

```text
{"log.level":"error",…,"service.name":"orders-service","req":{"id":"nvl-jaauptka-500",…},
 "trace_id":"a8a9ac27aa05223db66938650bd645ff","span_id":"0373ec9ad26ede04","context":"ExceptionsHandler",
 "error":{"type":"CheckoutFailedError","message":"Checkout failed","stack_trace":"CheckoutFailedError: Checkout failed\n    at OrderService.reserve (…)\n    …"},
 "message":"Checkout failed"}
{"log.level":"info",…,"service.name":"orders-service","req":{"id":"nvl-jaauptka-500",…},"user":{"id":"ada-customer"},
 "trace_id":"a8a9ac27aa05223db66938650bd645ff","span_id":"aad6855c1f66de5a","responseTime":5,
 "error":{"type":"CheckoutFailedError","message":"Checkout failed","stack_trace":"…"},
 "http":{"response":{"status_code":500,"headers":{"x-powered-by":"Express","correlation-id":"nvl-jaauptka-500",…},"body":{"bytes":52}}},
 "message":"request errored"}
```

## The template of `@leyyo/log-ecs`

`ecs.buildTemplate()` returns a component template body, `{ _meta, template }`, with no name and
no index pattern: the deployment names it and puts it into an index template (nvl-t799). The
suite installs it as `nvl-logs-leyyo-fields@leyyo` and deletes it at its end. It types the ECS
fields of the packages the process loaded and the `ctx` object, which is `dynamic: false`: a key
the template does not name is kept in the document and is no field. Since `@leyyo/log-ecs` of
2026-12-24 it also types the two fields of the listener's line, `messaging.destination.partition.id`
(`long`) and `messaging.kafka.offset` (`keyword`); before, they were not in it and the index mapped
them on its own, to the same types.

## Kibana

The suite makes a data view per row through Kibana's HTTP API (`POST
/api/data_views/data_view`): `nvl-logs-leyyo`, `nvl-logs-nest-json`, `nvl-logs-nest-pino`, each on
the index of its row (nvl-t798). The Leyyo and pino rows get `@timestamp` as their time field;
the JSON row has no date field to give, so its data view has no time filter. With
`LOGS_KEEP=true` the indices and the data views stay for a look in Discover; the next run
replaces them. The suite reads no page of Kibana: what a filter finds is asserted with the same
term queries against Elasticsearch.

Discover after one kept run, taken by hand and cut to the query and the result (not part of the
suite). The same request across the two services:

Leyyo, one filter, `ctx.correlationId : "…"`:

![Kibana Discover, Leyyo: four lines of two services found by one filter](docs/kibana-leyyo.png)

NestJS with nestjs-pino and `@elastic/ecs-pino-format`, two fields joined by `or`:

![Kibana Discover, nestjs-pino: five lines found by two fields](docs/kibana-nest-pino.png)

NestJS with `ConsoleLogger` and `json: true`, a search for the id:

![Kibana Discover, the JSON logger: no line found](docs/kibana-nest-json.png)

## Code

Lines without blank lines and comments, of `src/`:

| What                                  | NestJS, `json: true` | nestjs-pino and ECS | Leyyo |
| ------------------------------------- | -------------------- | ------------------- | ----- |
| The two services, files               | 18                   | 19                  | 26    |
| The two services, lines               | 308                  | 342                 | 351   |
| Of them, for the log                  | 14 (the two entries) | 48                  | 18    |
| Lines that pass or log the id by hand | 12                   | 12                  | 0     |
| Lines that mask personal data         | 0                    | 2 (`redact`)        | 3     |

The NestJS counts are of the first run; `shop/field-log.ts` and the two `*.documented.main.ts`
entries came later to run both call forms from one code and are not counted: an application with
one logger writes its call directly, the same number of lines in either form.

Leyyo's 18 lines are `log-setup.ts` (11) and `template.main.ts` (7), the entry that prints the
template. Its file count is higher because a config, an error, a remote and a setup service are
a file each. Four of Leyyo's 351 lines (362 in 27 files until `PORT` took the place of the stock service's config file `prj.config.ts`, `@leyyo/server` 2.0.112) are new with `@leyyo/scheduler` 2.0.62: the entry of the
stock service states why the runs of its job may be kept in memory
(`schedulers.attachMemory('main', { memory: { reason } })`). Without them the service does not
start with `NODE_ENV=production` (`leyyo.scheduler.memory-refused`; it started and warned
before); with them every start writes a developer warning with the reason. `ScheduleModule` of
NestJS keeps its jobs in memory too and asks for nothing: fewer lines and no failed start there,
and nothing that tells the reader that every pod runs the job.

## Where NestJS is ahead or equal

- **Equal, with the documented call: every line in the index, and the hand-written correlation id
  a filter of its own** (nvl-t1094, nvl-t1095). Leyyo's is on every line without code; NestJS's on
  the lines the application wrote, with 12 lines that pass and log it.
- **The status is a filterable number on a line of every request** on the pino row; Leyyo has no
  status field and no line for a 201 or a 422 (nvl-t788, nvl-t791).
- **Equal, the user is a clear value**, so a filter by one customer works: on the pino row on
  the last line of a request, on Leyyo on every line of the request once the mapping asks for it
  (`isClear`); it was `[Redacted]` before `@leyyo/core` 2.0.176 (nvl-t793).
- **The cause chain as structured fields**: the JSON logger of NestJS nests the causes with
  their own properties (`error.cause.code`), each a keyword in the index; Leyyo has them in one
  text (nvl-t784, nvl-t790). Since `@leyyo/core` 2.0.194 that text holds the `code`, `errno`,
  `syscall`, `address` and `port` of the root error too (it had the name and the message only),
  so a text search for `ECONNREFUSED` in `ctx.causes` finds the line; a term filter or an
  aggregation by the code still works on the NestJS row only.
- **Equal**: one trace id finds the request in both services, over HTTP and Kafka, on the pino row
  and, since `@leyyo/app-otel` 2.0.18, on Leyyo (nvl-t786, nvl-t800); the error class is a keyword
  on every row (nvl-t789); the logger name is a keyword on every row (nvl-t792); the service name
  is on every line of the pino row and of Leyyo (nvl-t794); the caller gets the same statuses and
  the same 422 body of the stock service, and the 500 tells the caller nothing on both (nvl-t782);
  no row sends the customer's token to the stock service (nvl-t800).

## Left as it is, on purpose

Decided 2026-12-26 (nvl-1051, by the session that works the nvl items):

- **The application's values and the causes stay one JSON text each** (`ctx.fields`,
  `ctx.causes`), as `@leyyo/log-ecs` writes every value it has no mapping for. Written as fields,
  each key of every service's objects and causes would become a field of the shared index: a key
  that is a number in one service and a text in another fails the lines of the second (a mapping
  conflict), and the count of fields grows with every service, toward Elasticsearch's limit of
  1000 fields per index. What a team filters on, it maps once, by name (`to.field` and
  `to.label` of the schema, typed by `buildTemplate()`), and those fields are keywords like the
  pino row's. The pino row writes every key as a field and pays that risk in exchange for not
  writing the mappings.

## Findings on Leyyo

- Fixed since `@leyyo/app-otel` 2.0.18: `@Remote` over `@leyyo/http-fetch` with `@leyyo/app-otel`
  sent `traceparent` with two values joined by a comma (the same trace id, two span ids), so the
  called service started a new trace. It sends one value now and the called service continues
  the trace (nvl-t800, nvl-t786).
- Since `@leyyo/core` 2.0.165 the 422 the caller gets has `name`, `message`, `params`, `status`,
  `time` and `correlation` and no `services` (nvl-t782); up to 2.0.164 it carried
  `"services":["stock-service","orders-service"]`, the two services the error went through. A
  caller outside the platform no longer gets the field, and an HTTP hop between two services is
  not trusted by default either, so the orders service does not get it from the stock service.
  The README of `@leyyo/core` names `SERVER_IS_BAGGAGE_TRUSTED` (on the services behind the
  gateway) and `PROPAGATION_TRUSTED_KINDS` as the way to keep it between services; the sample runs
  with the defaults and neither was run here. The chain is found in the log by the correlation id
  (nvl-t785).
- No status field in the log: the status of a failure is in the JSON text `ctx.fields`
  (nvl-t788), and a 422 leaves no line (nvl-t791).
- Fixed in `@leyyo/core` 2.0.176: `user.id` mapped from `caller.tokens.userId` arrived as
  `[Redacted]` and could not be asked for clear (nvl-t793).
- `buildTemplate()` has no name (nvl-t799). It lacked `messaging.destination.partition.id` and
  `messaging.kafka.offset` up to `@leyyo/log-ecs` 2.0.11; fixed on 2026-12-24.
- The consumer group of a listener is `{service}.{purpose}` (`stock-service.shelf`); the suite
  could not put its `nvl-logs` prefix on it and deletes the group by that name.
- Seen by hand, not asserted: at its stop each service warns `traces not flushed: the collector
cannot be reached`; with `SECURITY_JWT_SECRET` in the environment of the stock service, which
  has no JWT provider, it warns that the key matches no config field.

## Not measured

- Filebeat or Elastic Agent themselves, their own fields (`agent.*`, `log.file.path`,
  `container.*`) and their handling of a refused line; the shipper of the suite sends the lines
  as they are.
- A real `logs-*-*` data stream with ILM; the indices here are plain indices with `ecs@mappings`.
- The Leyyo row without `ecs@mappings`, and the NestJS rows with a mapping written for them.
- The access line of the Leyyo server and `LOG_PII_KEYS`; both were left at their defaults.
- A fourth NestJS row with nestjs-cls and a filter of the application (`workspaces/trace`,
  nvl-t501), and `json: true` with the fields passed another way than the docs' object.
- OpenTelemetry's log export (OTLP logs) in place of stdout, and a collector receiving the spans.
- The pages of Kibana (Discover, the field list): only its data views API was called.
- Log volume, line sizes and throughput.
