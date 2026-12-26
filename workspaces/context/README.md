# The context of a call

What a place of the code knows about the call it runs in, without the request being handed to
it, and how far the correlation id of a call travels (nvl-16, nvl-31), on NestJS 12 and on Leyyo.
Each side is two services: A, the orders, and B, the stock. A signed-in customer places an order
in Turkish with `Correlation-Id: nvl-corr-…`. The handler of A calls a service; the service
calls B over HTTP and over gRPC, adds a job to a queue and triggers a scheduled job; B publishes
an event on Kafka that A consumes. A WebSocket message and a GraphQL query reach the same
service of A. Every hop notes the id, the caller and the language it knows and writes a log
line; the suite reads the notes (`GET /trail`), the lines and the answers. Every entry point is
built with its application's compiler settings and started from `dist/` as a process of its own,
with `NODE_ENV=production`.

```sh
npm test -w @leyyo/nest-vs-leyyo-context
```

It needs `ly-kafka-test` (`BROKER_KAFKA_BROKERS`) and `ly-postgres` (`SQL_POSTGRES_HOST`,
`SQL_POSTGRES_PORT`, `SQL_POSTGRES_DATABASE`, `SQL_POSTGRES_USER`, `SQL_POSTGRES_PASSWORD=...`);
without them the suite is skipped.

Tested (2026-12-04, macOS): Node.js 26.12.1, TypeScript 6.0.3, Kafka 4.1.0 (`apache/kafka:4.1.0`),
PostgreSQL 16 (`postgres:16-alpine`); `@nestjs/core`, `@nestjs/common`, `@nestjs/microservices`
and `@nestjs/websockets` 12.6.3 on Express and `ws` 8.23.0, `@nestjs/axios` 12.0.2 (axios
1.22.0), `@grpc/grpc-js` 1.14.7, kafkajs 2.2.4, `@nestjs/outbox` 0.1.4 on `@nestjs/typeorm`
12.0.3 (typeorm 1.1.4), `@nestjs/schedule` 12.0.4, `@nestjs/graphql` and `@nestjs/apollo` 14.2.2
(`@apollo/server` 5.5.4), `@nestjs/jwt` 12.0.5, and nestjs-cls 7.1.0; `@leyyo/core` 2.0.165,
`@leyyo/server` 2.0.75 on `@leyyo/server-node` 2.0.22, `@leyyo/http` 2.0.50 with
`@leyyo/http-fetch` 2.0.27, `@leyyo/common-http` 2.0.67, `@leyyo/grpc` 2.0.45 with
`@leyyo/grpc-grpcjs` 2.0.19, `@leyyo/broker` 2.0.66 with `@leyyo/broker-kafka` 2.0.35,
`@leyyo/queue` 2.0.66 with `@leyyo/queue-pgboss` 2.0.41 (pg-boss 12.40.1), `@leyyo/scheduler`
2.0.42 with `@leyyo/scheduler-croner` 2.0.17, `@leyyo/websocket` 2.0.39 with
`@leyyo/websocket-ws` 2.0.25, `@leyyo/graphql` 2.0.44 with `@leyyo/graphql-http` 2.0.27,
`@leyyo/caller` 2.0.16, `@leyyo/caller-language` 2.0.12, `@leyyo/security` 2.0.31 with
`@leyyo/security-jwt` 2.0.19. Run again on 2026-12-11 with `@leyyo/core` 2.0.196, `@leyyo/server`
2.0.98, `@leyyo/scheduler` 2.0.63 and `@leyyo/caller` 2.0.17, and on 2026-12-12 with `@leyyo/core`
2.0.216, `@leyyo/server` 2.0.105, `@leyyo/common-http` 2.0.74 and `@leyyo/queue` 2.0.74; what
changed with them is said where it is measured.

## The rows

- **Leyyo**: nothing is written for the id, but for one argument of one trigger of the scheduled
  job. `LanguageSetup` (9 lines) adds the language
  middleware of `@leyyo/caller-language`; the caller comes from the `jwt` scheme. A hop reads
  `asl.correlationId`, `caller.userId` and `callLanguage.value`.
- **NestJS, as documented** (`nest/src/hand/`): a class middleware reads or makes the id and sets
  the answer's header, every handler takes the request (`@Req()`, the GraphQL context, the
  upgrade request of a socket) and hands `contextOf(request)` down, and the services write the id
  and the language into every call, event, job and timer; an exception filter adds the id to an
  error body.
- **NestJS, `Scope.REQUEST`** (`nest/src/scoped/`): the same middleware, and a `RequestContext`
  with `@Inject(REQUEST)` as the Injection scopes chapter shows. Three hops only: the service of
  the handler, the HTTP call to B and the Kafka event back. It is the row that counts instances
  per request; nothing of it is timed. First written, it does not score: the documentation
  discourages the scope for this (below, "Instances per request").
- **NestJS, nestjs-cls** (`nest/src/cls/`): the third-party package that the documentation's
  async-local-storage recipe names (`recipes/async-local-storage.md:17, 232`). Its middleware for HTTP and
  GraphQL, `ClsInterceptor` on the Kafka handler, the gRPC controller and the WebSocket gateway,
  `@UseCls()` on the job of the queue.

The queue of the NestJS rows is `@nestjs/outbox` on PostgreSQL, the one `workspaces/signup-email`
chose; Leyyo's is `@leyyo/queue-pgboss`. The scheduled job "triggered by the call" is a dynamic
timeout of `@nestjs/schedule` on NestJS and a `@Scheduler` job on Leyyo, triggered three ways:
`scheduler.trigger(RestockScheduler)`, the same with `{ correlationId }`, and
`scheduler.commands.trigger('RestockScheduler')`.

Other topics measured parts of this and are not repeated here: the id in a log line and an error
body of one service in `workspaces/trace` (nvl-t488, nvl-t501), the Kafka headers in
`workspaces/messaging`, the queue in `workspaces/signup-email`, gRPC and WebSocket in
`workspaces/rate-limit` and `workspaces/websocket`, GraphQL in `workspaces/graphql`, scheduled
jobs in `workspaces/cron`, the caller handed on, request-scoped and from nestjs-cls in
`workspaces/roles` (nvl-t416 to nvl-t418), the id through a generated SDK in `workspaces/sdk`
(nvl-t367, nvl-t371, nvl-t372) and the language of a text in `workspaces/texts`.

## The id, hop by hop

`Correlation-Id: nvl-corr-{row}` enters A. "present" is that id at the hop; "by hand" names the
code of the application that carried it there.

| Hop                                                           | Leyyo                                                                  | NestJS, as documented                                         | NestJS, `Scope.REQUEST`                         | NestJS, nestjs-cls                                                | Test               |
| ------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------- | ------------------ |
| the service below A's handler                                 | present, nothing handed to it                                          | present, handed down from `@Req()`                            | present, from the injected request              | present, from the store                                           | nvl-t722 to t725   |
| A's log line                                                  | present, in `context.correlationId` of the line                        | present where the log call writes it                          | the same                                        | the same                                                          | nvl-t726, nvl-t727 |
| HTTP call to B, B's handler and log                           | present                                                                | present, a header by hand; B's middleware reads it            | present, a header by hand                       | present, an Axios interceptor of the application                  | nvl-t728, nvl-t729 |
| gRPC call to B                                                | present                                                                | present, a `Metadata` by hand; B's handler reads it           | not built                                       | present, a `Metadata` by hand; `ClsInterceptor` with an id reader | nvl-t730, nvl-t731 |
| Kafka event from B, its consumer in A                         | present                                                                | present, a header by hand; the handler reads `KafkaContext`   | present, the injected request holds the message | present, a header by hand; `ClsInterceptor` with an id reader     | nvl-t732, nvl-t733 |
| the queue job                                                 | present                                                                | present, a header of the outbox message by hand               | not built                                       | present, a header by hand; `@UseCls()` with an id reader          | nvl-t734, nvl-t735 |
| the scheduled job, triggered in code                          | present since `@leyyo/scheduler` of 2026-12-16 (its own run id before) | present, by the closure of the timeout                        | not built                                       | present, the timeout inherits the store                           | nvl-t736, nvl-t737 |
| the scheduled job, triggered in code with `{ correlationId }` | present, one argument                                                  | –                                                             | –                                               | –                                                                 | nvl-t736           |
| the scheduled job, triggered as the command                   | present                                                                | –                                                             | –                                               | –                                                                 | nvl-t736           |
| a WebSocket message                                           | present (the id of the upgrade request)                                | present, the gateway keeps the upgrade request per client     | not built                                       | present, the gateway keeps it; `ClsInterceptor` reads the client  | nvl-t738, nvl-t739 |
| a GraphQL resolver                                            | present                                                                | present, handed down from the GraphQL context                 | not built                                       | present, the middleware                                           | nvl-t740, nvl-t741 |
| the answer's `Correlation-Id` header                          | present                                                                | present, the middleware                                       | present, the middleware                         | present, `setup` of the middleware                                | nvl-t742, nvl-t743 |
| the error body, an error of B answered by A                   | present, `correlation`                                                 | present, an exception filter and a mapping of the Axios error | not built                                       | present, the same two                                             | nvl-t744, nvl-t745 |

One order, the notes of both services, Leyyo:

```json
[
  {
    "hop": "orders.service",
    "correlationId": "nvl-corr-leyyo",
    "caller": "ada-customer",
    "language": "tr"
  },
  {
    "hop": "orders.scheduled",
    "correlationId": "01a23d8a-e18a-7943-a9b6-901f3324a471",
    "language": "en"
  },
  { "hop": "orders.scheduled-with-id", "correlationId": "nvl-corr-leyyo", "language": "en" },
  { "hop": "orders.scheduled-command", "correlationId": "nvl-corr-leyyo", "language": "en" },
  { "hop": "orders.queue", "correlationId": "nvl-corr-leyyo", "language": "en" },
  { "hop": "orders.kafka", "correlationId": "nvl-corr-leyyo", "language": "en" },
  { "hop": "stock.http", "correlationId": "nvl-corr-leyyo", "language": "en" },
  { "hop": "stock.grpc", "correlationId": "nvl-corr-leyyo", "language": "en" }
]
```

NestJS with nestjs-cls:

```json
[
  {
    "hop": "orders.service",
    "correlationId": "nvl-corr-cls",
    "caller": "ada-customer",
    "language": "tr"
  },
  { "hop": "orders.kafka", "correlationId": "nvl-corr-cls", "language": "tr" },
  { "hop": "orders.queue", "correlationId": "nvl-corr-cls", "language": "tr" },
  {
    "hop": "orders.scheduled",
    "correlationId": "nvl-corr-cls",
    "caller": "ada-customer",
    "language": "tr"
  },
  { "hop": "stock.http", "correlationId": "nvl-corr-cls", "language": "tr" },
  { "hop": "stock.grpc", "correlationId": "nvl-corr-cls", "language": "tr" }
]
```

### The log lines

The log call of the Leyyo application is `this._log.info('trail', { hop })`. The line of the
Kafka listener in A, three hops after the request (one line, formatted here):

```json
{
  "time": "2026-12-03T20:14:04.787Z",
  "level": "info",
  "logger": "Trail",
  "message": "trail",
  "fields": { "hop": "orders.kafka" },
  "context": { "kind": "event", "contextId": 39, "correlationId": "nvl-corr-leyyo" },
  "attributes": {
    "code.function.name": "StockReservedListener.reserved",
    "messaging.system": "kafka",
    "messaging.destination.name": "nvl-context-obiopznf-leyyo.stock-reserved",
    "messaging.consumer.group.name": "nest-vs-leyyo-context-leyyo.orders",
    "messaging.destination.partition.id": 0,
    "messaging.kafka.offset": "0"
  }
}
```

The line of every hop that has the id carries it there, with the kind of the call (`http`,
`grpc`, `event` for the Kafka listener, `queue` for the queue worker, `cron`) (nvl-t726). Since
`@leyyo/queue` 2.0.74 a queue job is a kind of its own; before, it was `event`.

The log call of the NestJS application writes the id into its message, on all three rows:
`this.logger.log(`trail ${hop} correlation=${context.correlationId}`)`.

```text
[Nest] 35578  - 12/03/2026, 11:19:58 PM     LOG [TrailLog] trail orders.kafka correlation=nvl-corr-hand
```

No line NestJS writes itself names the id (nvl-t727). A logger that adds it to every line is
what `workspaces/trace` measured (nestjs-pino with `genReqId`, nestjs-cls with an interceptor).

### The scheduled job on Leyyo

Since `@leyyo/scheduler` of 2026-12-16 (scheduler-317) a run started with
`scheduler.trigger(RestockScheduler)` takes the context of the call: its id and its language
(nvl-t736, nvl-t754). Before, it did not run under the id of the call that started it: its
correlation id was its run id, and the `run finished` line, written in the
context of the call, names both (nvl-t736). The README of `@leyyo/scheduler` says so: "A run's
correlation id is its run id, except for a trigger from a call".

```text
{"level":"info","logger":"leyyo.scheduler.Scheduler","message":"run finished","fields":{"job":"RestockScheduler","runId":"01a23d8a-e18a-7943-a9b6-901f3324a471","status":"success","durationMs":0,"errorCount":0,"result":{"type":"object","keys":1,"bytes":11}},"context":{"kind":"http","contextId":3,"correlationId":"nvl-corr-leyyo"}}
```

Two other triggers run under the id of the call (nvl-t736): the same call with the id handed to
it, `scheduler.trigger(RestockScheduler, { correlationId: asl.correlationId })`, the one place
where the Leyyo application passes an id on by hand, and
`scheduler.commands.trigger('RestockScheduler')`, the call behind the `trigger-job` command. None
of the three runs has the caller or the language of the call (nvl-t752, nvl-t754).

### The error body

B does not sell the bike `ghost`; A lets B's error through.

| Side                          | Status line                               | Body                                                                                                                                                                       | Test     |
| ----------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Leyyo                         | `HTTP/1.1 404 velo.shop.SkuNotFoundError` | `{"name":"velo.shop.SkuNotFoundError","message":"Bike ghost is not sold here","params":{"sku":"ghost"},"status":404,"time":1796328844912,"correlation":"nvl-ghost-leyyo"}` | nvl-t744 |
| NestJS, as documented and cls | `HTTP/1.1 404 Not Found`                  | `{"message":"Bike ghost is not sold here","error":"Not Found","statusCode":404,"correlation":"nvl-ghost-hand"}`                                                            | nvl-t745 |

Both answers carry the `Correlation-Id` header. On Leyyo the application writes
`@Throws(SkuNotFoundError)` on the contract and nothing else. Until `@leyyo/core` 2.0.165 the body
also ended with `services`, the two services the error passed; now that list is only for a caller
inside the platform, and an HTTP hop is untrusted by default, between A and B too. On the pair
started with `SERVER_IS_BAGGAGE_TRUSTED=true` on both services (`http` among
`PROPAGATION_TRUSTED_KINDS` does the same) the body ends with
`"services":["nest-vs-leyyo-context-leyyo","nest-vs-leyyo-context-leyyo"]` again (both entry
points live in one package, so they share a name; nvl-t744). On NestJS the
`correlation` field is the filter of the row (26 and 27 lines), and B's status and body reach A's
caller because the service catches the Axios error and throws an `HttpException` from it.

## The id the caller sent

| Incoming `Correlation-Id` | Leyyo                                                                                       | NestJS, the three rows                                                          | Test               |
| ------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------ |
| none                      | a UUID is made, echoed in the header, the same at every hop                                 | the same: the middleware makes a UUID                                           | nvl-t746, nvl-t747 |
| `nvl "722" <b>`           | not taken: 201, a new UUID in the header and at every hop; one line at debug, with both ids | kept as sent: in the header, at every hop of both services and in the log lines | nvl-t748, nvl-t749 |
| 2000 times `x`            | not taken: 201, a new UUID in the header and at every hop; one line at debug, its first 64  | kept as sent, through HTTP, gRPC, Kafka, the queue and the log                  | nvl-t750, nvl-t751 |

"Every hop" on Leyyo leaves out the run of `scheduler.trigger`, which has its run id in all three
cases. Leyyo answers 201; as started (the level is `info`) it writes no line that says the
caller's id was dropped, and the caller sees it only as another id in the header. A service
started with `LOG_LEVEL=debug` writes one line for it, in the service that got the id (the next
service gets the new id and writes none). It is the core's, `leyyo.core.Correlation`, since
`@leyyo/core` 2.0.195, for every transport: the header, the length, the first 64 characters of
what was sent (an ellipsis after them when there are more; only control characters are escaped,
so a quote is in the line once, as JSON writes it) and the id given instead. `@leyyo/server`
2.0.97 and later write no line of their own. The message is the same for both cases: the
2000-character id is "malformed" too.

```text
{"time":"…","level":"debug","logger":"leyyo.core.Correlation","message":"a malformed correlation id was replaced",
 "fields":{"header":"Correlation-Id","length":13,"start":"nvl \"722\" <b>","correlationId":"089f5d95-2c52-4a17-9184-cd3ff8d2c3cd"},
 "context":{"kind":"http","contextId":3,"correlationId":"089f5d95-2c52-4a17-9184-cd3ff8d2c3cd"},
 "attributes":{"code.function.name":"OrdersController.place","http.request.method":"POST","http.route":"/orders","url.path":"/orders"}}
{"time":"…","level":"debug","logger":"leyyo.core.Correlation","message":"a malformed correlation id was replaced",
 "fields":{"header":"Correlation-Id","length":2000,"start":"xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx…","correlationId":"1813ecfe-f4d9-4499-a1ea-29b440c7fa76"},
 "context":{"kind":"http","contextId":42,"correlationId":"1813ecfe-f4d9-4499-a1ea-29b440c7fa76"},
 "attributes":{"code.function.name":"OrdersController.place","http.request.method":"POST","http.route":"/orders","url.path":"/orders"}}
```

The NestJS rows keep whatever arrives because nothing in them checks it: `CorrelationMiddleware`
(13 lines) and the `idGenerator` of nestjs-cls take any non-empty string. A check is more code of
the application. The line the stock service of the documented row wrote:

```text
[Nest] 35577  - 12/03/2026, 11:19:59 PM     LOG [TrailLog] trail stock.http correlation=nvl "722" <b>
```

## The caller and the language

The customer `ada-customer` signs the request to A with a JWT; `Accept-Language: tr`.

| What the hop knows                              | Leyyo, as started       | Leyyo, two settings     | NestJS, as documented  | NestJS, `Scope.REQUEST` | NestJS, nestjs-cls     | Test                         |
| ----------------------------------------------- | ----------------------- | ----------------------- | ---------------------- | ----------------------- | ---------------------- | ---------------------------- |
| the caller, in A's service                      | yes                     | yes                     | yes, handed down       | yes                     | yes, a guard stores it | nvl-t722 to t725             |
| the caller, in the job the call scheduled       | no                      | no                      | yes, the closure       | not built               | yes, the store         | nvl-t752, nvl-t753           |
| the caller, in B, the Kafka consumer, the queue | no                      | no                      | no                     | no                      | no                     | nvl-t752, nvl-t753, nvl-t755 |
| the language, in A's service                    | `tr`                    | `tr`                    | `tr`                   | `tr`                    | `tr`                   | nvl-t722 to t725             |
| the language, in B over HTTP                    | `en`                    | `tr`                    | `tr`, a header by hand | `tr`, a header by hand  | `tr`, the interceptor  | nvl-t754 to t756             |
| the language, in B over gRPC                    | `en`                    | `tr`                    | `tr`, metadata by hand | not built               | `tr`, metadata by hand | nvl-t754 to t756             |
| the language, in the Kafka consumer             | `en`                    | `tr`                    | `tr`, a header by hand | `tr`, a header by hand  | `tr`, a header by hand | nvl-t754 to t756             |
| the language, in the queue job                  | `en`                    | `tr`                    | `tr`, a header by hand | not built               | `tr`, a header by hand | nvl-t754 to t756             |
| the language, in the scheduled job              | `tr` (since 2026-12-16) | `tr` (since 2026-12-16) | `tr`, the closure      | not built               | `tr`, the store        | nvl-t754 to t756             |
| the language of a WebSocket message             | `tr`                    | not run                 | `tr`, kept per client  | not built               | `tr`, kept per client  | nvl-t738, nvl-t739           |
| the language of a GraphQL resolver              | `tr`                    | not run                 | not asserted           | not built               | not asserted           | nvl-t757                     |

No side sends the caller to B: neither forwards the token, and the suite did not ask them to.
What differs is inside A: a timeout planned by the call keeps the caller on both full NestJS
rows, and a scheduled run of Leyyo has none (it has the id and the language since
`@leyyo/scheduler` of 2026-12-16).

"Two settings" is `SERVER_IS_BAGGAGE_TRUSTED=true` and
`PROPAGATION_TRUSTED_KINDS=event;grpc;queue` on both Leyyo services: as started, a Leyyo service sends the language on and the receiving service
does not take it from a caller it was not told to trust. With them the language reaches HTTP,
gRPC, the Kafka listener and the queue worker; the three scheduled runs keep the language of A,
`tr`, also without them since `@leyyo/scheduler` of 2026-12-16 (`en` before; nvl-t754, nvl-t755).
Since `@leyyo/core` 2.0.211 trusting `event` no longer covers queue jobs, so a list written as
`event;grpc` before leaves the queue worker in `en` (seen when the packages moved on 2026-12-12). The
Leyyo answer also says which language it was written in, `Content-Language: tr` and
`Vary: Accept-Language` (nvl-t742); the NestJS rows set neither (nvl-t743).

## Instances per request (not timed)

What `Scope.REQUEST` costs was counted as constructed objects, not as time: each class counts its
constructor calls and `GET /constructions` answers them.

| Row                           | Objects constructed for one order, service A                                                             | Service B                                                             | After four orders | Test     |
| ----------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ----------------- | -------- |
| NestJS, `Scope.REQUEST`       | 7: `RequestContext` 2, `ScopedTrail` 2, `OrderService` 1, `OrdersController` 1, `StockReservedHandler` 1 | 4: `RequestContext`, `ScopedTrail`, `StockService`, `StockController` | 28 and 16         | nvl-t758 |
| NestJS, as documented and cls | 0                                                                                                        | 0                                                                     | 0                 | nvl-t759 |

The HTTP request makes one set (context, trail, service, controller) and the Kafka message a
second (context, trail, handler): the scope bubbles up to every class that injects
`RequestContext`. The row has one more turn the others do not: `RequestContext` is made before
the guards run, so it reads `request.user` on each use, not in its constructor; read in the
constructor, the caller is `undefined`. Latency was not measured.

**Which row scores (nvl-1066).** Leyyo constructs nothing for a request (0), and so do the two
NestJS rows a team following the documentation would write here: the documented row that hands
`contextOf(request)` down and the `nestjs-cls` row, 0 in A and in B after four orders (nvl-t759).
The result is therefore **equal**. The `Scope.REQUEST` row is kept as "first written", to count
what that scope costs; it does not score, because the Injection scopes chapter of the
documentation itself steers away from it for this: "we strongly recommend using the default
singleton scope" and, for a value of the current request, an `AsyncLocalStorage` store that
"keeps every provider a singleton" (`fundamentals/provider-scopes.md:154, 158` of
docs.nestjs.com).

## Code

Lines without blank lines and comments, both services of a side.

| What                                                                                                                     | Files | Lines |
| ------------------------------------------------------------------------------------------------------------------------ | ----- | ----- |
| Leyyo, the whole application (`leyyo/src/`), written by hand                                                             | 39    | 521   |
| Leyyo, generated: `src/gen/stock-service.numbers.ts` of `@leyyo/grpc`                                                    | 1     | 19    |
| NestJS, what the rows share (`nest/src/shop/`)                                                                           | 15    | 197   |
| NestJS, as documented (`nest/src/hand/` and its two entries)                                                             | 16    | 335   |
| NestJS, `Scope.REQUEST`, three hops (`nest/src/scoped/` and its two entries; it also uses two files of `hand`, 24 lines) | 11    | 211   |
| NestJS, nestjs-cls (`nest/src/cls/` and its two entries)                                                                 | 19    | 433   |

For the same nine hops the documented NestJS row is 532 lines in 31 files (plus a 16-line
`.proto`), the nestjs-cls row 630 in 34, Leyyo 521 in 39 written by hand (540 in 40 with the generated numbers of the `.proto`; 544 before `PORT` took the place of the config, `@leyyo/server` 2.0.112): the same size. Four of Leyyo's lines
are new with `@leyyo/scheduler` 2.0.62: the entry of the orders service states why the runs of its
one job may be kept in memory (`schedulers.attachMemory('main', { memory: { reason } })`); without
them the service does not start with `NODE_ENV=production` (finding 7). What differs is how much
of it is there for the context:

| Row                     | Files that exist only for the context                                                                                                           | Lines elsewhere that name it (a pattern count, an order of size) |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Leyyo                   | 1 file, 9 lines (`language-setup.service.ts`); none for the id                                                                                  | 4: `Trail` reads the three values, one trigger is handed the id  |
| NestJS, as documented   | 3 files, 50 lines (the middleware, `contextOf` and `headersOf`, the filter)                                                                     | 53 in the other 11 files of the row                              |
| NestJS, `Scope.REQUEST` | 1 file, 37 lines (`request-context.ts`), and the middleware and `contextOf` of the documented row                                               | 16 in 5 files                                                    |
| NestJS, nestjs-cls      | 5 files, 137 lines (the module with its id readers and setups, the store type, `OutgoingContext`, the guard that stores the caller, the filter) | 49 in 10 files                                                   |

nestjs-cls takes the context out of the signatures (`place(input)` instead of
`place(input, context)`), not out of the application: what leaves the service is still written
by hand (`OutgoingContext`, 32 lines), and each transport no middleware runs for needs its own id
reader.

## Left as it is, on purpose

Decided 2026-12-26 (nvl-1049, by the session that works the nvl items):

- **A triggered run has no caller.** The run starts after the call has answered, maybe minutes
  later and on its own lease; carried along, the caller would act there with a session that may
  have ended or lost its rights, and no check of the call would run again. The id and the
  language go with the run, so its lines join the call's and its texts are in the caller's
  language; who asked is kept as `triggeredBy` (`{ by }`), as data, not as a caller that passes
  the run's security.
- **The language stops at the first service unless the deployment trusts its peers.** A header
  of language, tenant or caller that a client can write is read from another service only when
  `SERVER_IS_BAGGAGE_TRUSTED` and `PROPAGATION_TRUSTED_KINDS` say that the sender is one of the
  deployment's own (nvl-t754, nvl-t755); trusted by default, any client could set them.
- **A scheduler that keeps its runs in memory states why** (four lines, or
  `SCHEDULER_MEMORY_REASON`): with two pods every timer runs twice, and a run of a pod that dies
  is lost; NestJS says nothing of either.

## Where NestJS is ahead or equal

- **A timeout planned by the call keeps the caller.** On the documented row by its closure, with
  nestjs-cls with no code at all: the id, the caller and the language (nvl-t737, nvl-t753). A
  Leyyo run started with `scheduler.trigger` keeps the id and the language of its call since
  `@leyyo/scheduler` of 2026-12-16 (scheduler-317; up to then its own id unless handed, and `en`),
  but not the caller (nvl-t736, nvl-t752, nvl-t754).
- **The language reaches every hop of every NestJS row**, because the code of each call sends it
  (nvl-t756). Leyyo as started stops it at service A; two settings carry it to four of the seven
  later hops (nvl-t754, nvl-t755).
- **The total is the same size**: 532 lines on the documented row, 521 written by hand on Leyyo (540 with the 19 generated).
- **The scheduler starts in production without a word on NestJS.** `ScheduleModule.forRoot()`
  keeps its timers in the memory of the process and says nothing; Leyyo with a memory store
  refuses to start outside development and test until a reason is stated (four lines, or
  `SCHEDULER_MEMORY_REASON`), and then warns at every start (finding 7). Less to write and no
  failed start on NestJS; nothing tells its reader that every pod runs its own timers.
- **The id at every hop, the made id, the header of the answer and the id in an error body are
  there on both sides** (nvl-t728 to nvl-t747); on NestJS as code of the application.
- **No object is constructed per request on the documented and the `nestjs-cls` rows**, as on
  Leyyo (nvl-t759); only the `Scope.REQUEST` row, which the documentation discourages, constructs
  7 in A and 4 in B (nvl-t758).
- **`REQUEST` in a Kafka handler holds the message on NestJS 12**, so the request-scoped row
  reads the id of an event with no extra code in the handler (nvl-t733).
- **The caller stops at service A on both sides** (nvl-t752, nvl-t753).

## Findings on the Leyyo side

1. A run started with `scheduler.trigger(Job)` does not carry the correlation id of the call that
   started it; the id of the run is its run id, joined to the call only by the `run finished`
   line (nvl-t736). It is documented, and `{ correlationId: asl.correlationId }` or
   `scheduler.commands.trigger(name)` keep the id; it is still the one hop of the nine where the
   Leyyo application has to pass the id itself, and the default is the form that loses it.
2. No scheduled run has the caller or the language of the call that triggered it, whichever
   trigger started it (nvl-t752, nvl-t754, nvl-t755). The timeout of the NestJS rows has both
   (nvl-t737).
3. As started, the language of the caller is not taken by the next service or by the listener and
   the worker of the same service: every later hop runs in `en` (nvl-t754). It takes
   `SERVER_IS_BAGGAGE_TRUSTED=true` and `PROPAGATION_TRUSTED_KINDS=event;grpc;queue` (nvl-t755).
4. A malformed or 2000-character `Correlation-Id` is replaced: 201 and a new UUID in the header.
   With `LOG_LEVEL=debug` the service that got it writes one debug line with the header, the
   length, the first 64 characters of the id and the id given instead (nvl-t748, nvl-t750). As
   started, at `info`, there is none: a caller who searches the log for the id it sent finds it
   only where the level is `debug`, and an id longer than 64 characters only by its start. The
   message of the line calls the 2000-character id malformed too. Fixed in `@leyyo/core` 2.0.195
   and `@leyyo/server` 2.0.97: on core 2.0.194 the request drew two debug lines of two packages
   (the server's with the first 32 characters, the core's with the first 64 and a backslash
   before each quote, under two messages and two field names); now the core writes the only
   line, with the id as it was sent.
5. No longer seen on `@leyyo/core` 2.0.194: with the environment of the suite the orders service
   warned at its start, `leyyo.core.config.unmatched`, "QUEUE_BULLMQ_URL (env) matches no config
   field" (the key belongs to another queue provider that the application does not load). The
   same environment now draws no warning; the `config loaded` line counts the key as
   `"removed":1`.

6. Since `@leyyo/core` 2.0.165 the error body of B that A lets through no longer lists the
   services it passed (nvl-t744): the caller of A gets the name, the message, the params and the
   id, and finds the chain in the logs by the id. Like the language (finding 3), the list crosses
   an HTTP hop only when the receiving service trusts its callers
   (`SERVER_IS_BAGGAGE_TRUSTED=true` or `http` among `PROPAGATION_TRUSTED_KINDS`), on both
   services; the README of `@leyyo/core` says so.
7. Since `@leyyo/scheduler` 2.0.62 the orders service as it was written (`CronerProvider.create()
.attach()` and no store) does not start with `NODE_ENV=production`: the start fails with
   `leyyo.scheduler.memory-refused`, "The scheduler store main would keep its runs in memory in
   production", and the fix in the error names both ways out (`SchedulerRecords` of
   `@leyyo/scheduler-records`, or a stated reason). Before, it started and warned. The
   sample states the reason in its entry; the start then writes the developer warning
   `leyyo.scheduler.memory.exception` with that reason. It is a change that stops a service that
   started before, with no step in between.

Not a defect, but it shaped the suite: the group of a Leyyo listener is `{service}.{purpose}`
(`nest-vs-leyyo-context-leyyo.orders`), so the three Leyyo pairs of the suite share it and run one
after the other.

## Not measured

- Latency and memory of `Scope.REQUEST`, of nestjs-cls and of Leyyo's context: only constructed
  objects were counted.
- The `Scope.REQUEST` row over gRPC, the queue, the scheduled job, WebSocket, GraphQL and the
  error body: not built. The handlers of `@nestjs/outbox` and the timers of `@nestjs/schedule`
  have no request to inject.
- The caller in B: no side forwards the token or signs the call between the services
  (`workspaces/roles` measured the caller inside one service, `workspaces/sdk` the id through a
  generated client).
- The caller of a WebSocket message and of a GraphQL query: both are sent without a token.
- Where Leyyo's limit for an id lies (which characters, which length): only the two ids of the
  table were sent.
- `traceparent` and the trace of OpenTelemetry (`workspaces/logs`, nvl-t800), a Kafka message
  with a wrong or missing `correlation-id` header, a retried job and a dead letter.
- A cron pattern that fires on its own: the scheduled job here is only the one a call triggers.
- A change of the header's name (`CorrelationConfig`) and the `X-Correlation-Id` form.
- Fastify, and a NestJS logger that writes the id into every line (see `workspaces/trace`).
