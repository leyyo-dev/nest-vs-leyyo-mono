# Rate limit on four transports

The same limit, 5 calls in 10 seconds per caller, on the four ways the Velo web shop answers "is
this bike in stock": HTTP (`GET /stock/:bikeId`), GraphQL (`stock(bikeId)` at `/graphql`),
WebSocket (the message `stock.read` at `/ws`) and gRPC (`velo.shop.v1.StockService/ReadStock` on a
port of its own). Each side is one application that serves all four, built with its own compiler
settings and started from `dist/` as a real process; the suite is the caller and asserts what
call 6 gets (nvl-24).

```sh
npm test -w @leyyo/nest-vs-leyyo-rate-limit
```

It needs no container: both sides count in the memory of the process.

Tested (2026-12-03): Node.js 26.12.1, TypeScript 6.0.3; `@nestjs/core`, `@nestjs/common`,
`@nestjs/websockets`, `@nestjs/platform-ws` and `@nestjs/microservices` 12.6.3 on Express,
`@nestjs/throttler` 6.8.0, `@nestjs/graphql` and `@nestjs/apollo` 14.2.2 on `@apollo/server` 5.5.2
(graphql 16.15.0), `@grpc/grpc-js` 1.14.7, `@grpc/proto-loader` 0.8.1; `@leyyo/core` 2.0.159,
`@leyyo/caller-limit` 2.0.22 (on rate-limiter-flexible 11.6.2), `@leyyo/caller-ip` 2.0.15,
`@leyyo/caller` 2.0.16, `@leyyo/server` 2.0.68 on `@leyyo/server-node` 2.0.22, `@leyyo/graphql`
2.0.43 with `@leyyo/graphql-http` 2.0.26, `@leyyo/websocket` 2.0.39 with `@leyyo/websocket-ws`
2.0.25, `@leyyo/grpc` 2.0.44 with `@leyyo/grpc-grpcjs` 2.0.19, `@leyyo/security` 2.0.31. The
suite calls with `fetch`, ws 8.23.0 and `@grpc/grpc-js`.

Run again (2026-12-25) on `@leyyo/core` 2.0.295, `@leyyo/caller-limit` 2.0.27, `@leyyo/caller-ip`
2.0.18, `@leyyo/caller` 2.0.19, `@leyyo/server` 2.0.153 on `@leyyo/server-node` 2.0.43,
`@leyyo/graphql` 2.0.55 with `@leyyo/graphql-http` 2.0.34, `@leyyo/websocket` 2.0.57 with
`@leyyo/websocket-ws` 2.0.34, `@leyyo/grpc` 2.0.61 with `@leyyo/grpc-grpcjs` 2.0.21 and
`@leyyo/security` 2.0.55: one row changed, the headers of the refused GraphQL call (nvl-t323).

Run again (2026-12-26) on `@leyyo/core` 2.0.298, `@leyyo/caller-limit` 2.0.28, `@leyyo/common-http`
2.0.92, `@leyyo/server` 2.0.155 and `@leyyo/graphql-http` 2.0.36: allowed GraphQL answers now carry
`RateLimit` and `RateLimit-Policy` (nvl-t323), and so does a GraphQL field refused by the limit of
its route (nvl-t328); every other test answered as before (17 of 17).

## What each side writes

| Row                             | Entry point              | The limit                                                                                                                                                                                                                                                                                   |
| ------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo, the limit of every call  | `leyyo` `main`           | `@leyyo/caller-limit` as its README starts: `pipeline.use(registry.get(CallerIp))` and `pipeline.use(registry.get(RateLimit))` before the handlers are imported, the numbers by `rateLimiter.settings.configure({ points: 5, windowMs: 10_000 })`. Nothing on the handlers                  |
| Leyyo, the limit of a route     | `leyyo` `routes.main`    | the README's second form: `@RateLimit({ points: 5, windowMs: 10_000 })` on each of the four handlers, `pipeline.use(registry.get(CallerIp))` once                                                                                                                                           |
| NestJS, a guard per transport   | `nest` `main`            | `@nestjs/throttler` as its documentation writes it: `ThrottlerModule.forRoot([{ ttl: 10_000, limit: 5 }])`, `@UseGuards(ThrottlerGuard)` on the controller, the `GqlThrottlerGuard` of its GraphQL section on the resolver, the `WsThrottlerGuard` of its Websockets section on the gateway |
| NestJS, the first recipe alone  | `nest` `global.main`     | `{ provide: APP_GUARD, useClass: ThrottlerGuard }` and no guard on the resolver, the gateway or the gRPC controller                                                                                                                                                                         |
| NestJS, the stock guard on gRPC | `nest` `grpc-guard.main` | `@UseGuards(ThrottlerGuard)` on the `@GrpcMethod` controller; the documentation of the throttler names nothing for gRPC or microservices, so this is what a team tries first, not a documented way                                                                                          |

The NestJS application is the hybrid application of the documentation: HTTP, GraphQL (Apollo,
code first) and WebSocket (`WsAdapter` of `@nestjs/platform-ws`) on one port,
`connectMicroservice({ transport: Transport.GRPC })` on a second. The Leyyo application attaches
`NodeHttpProvider`, `WsLibProvider`, `@leyyo/graphql-http` and `GrpcJsServerProvider`; its gRPC
contract is code first (`@GrpcApi`), its `.proto` and numbers module written once by
`grpcContract.files(StockApi)`.

Both sides count by the caller's address by default: `caller.ip` of `@leyyo/caller-ip`, `req.ip`
in the throttler.

## Call 6, per transport

Six calls from one address, a new process per scenario.

| Transport | Leyyo, the limit of every call                                                                                               | NestJS, a guard per transport                                                                                                     | Test     |
| --------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | -------- |
| HTTP      | refused: 429, the error body with `retryAfterSeconds`                                                                        | refused: 429, `{"statusCode":429,"message":"ThrottlerException: Too Many Requests"}`                                              | nvl-t322 |
| GraphQL   | refused: HTTP 429, one error with `extensions.name`, `status` 429 and `params.retryAfterSeconds`                             | refused: HTTP 200, `data: null`, the error `ThrottlerException: Too Many Requests` with `extensions.code` `INTERNAL_SERVER_ERROR` | nvl-t323 |
| WebSocket | refused: an `error` frame with `replyTo`, the error name, `status` 429 and `retryAfterSeconds`; the connection stays open    | refused: the `exception` event `Internal server error`; the connection stays open                                                 | nvl-t324 |
| gRPC      | refused: `RESOURCE_EXHAUSTED` (8), `Too Many Requests`, a `google.rpc.ErrorInfo` with the error name and `retryAfterSeconds` | **not limited**: all 7 calls answered; the documentation has no guard for it                                                      | nvl-t325 |

### What tells the caller the limit and when to come back

| Transport | Leyyo                                                                                                                                                                                                | NestJS                                                                                                                                 | Test     |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| HTTP      | every answer: `RateLimit-Policy: "app";q=5;w=10` and `RateLimit: "app";a=4;w=10` (the IETF draft's fields); the refused one also `Retry-After: 10` and `a=0`                                         | allowed answers: `X-RateLimit-Limit: 5`, `X-RateLimit-Remaining: 4`, `X-RateLimit-Reset: 10`; the refused one: `Retry-After: 10` alone | nvl-t322 |
| GraphQL   | every answer (since `@leyyo/graphql-http` 2.0.36): `RateLimit-Policy` and `RateLimit: "app";a=4;w=10`; the refused one also `Retry-After: 10`, `a=0`, and `retryAfterSeconds` in `extensions.params` | the same headers as over HTTP, `Retry-After: 10` on the refused answer; nothing in the body                                            | nvl-t323 |
| WebSocket | `params.retryAfterSeconds` in the error frame; nothing on the allowed frames                                                                                                                         | nothing: `Internal server error` names neither the limit nor a time                                                                    | nvl-t324 |
| gRPC      | `retryAfterSeconds` in the `ErrorInfo` of `grpc-status-details-bin`; no metadata of its own for the limit                                                                                            | –                                                                                                                                      | nvl-t325 |

The bodies, as answered.

Leyyo, HTTP (the status line reads `429 leyyo.core.TooManyRequestsError`, the name of the error
as the reason phrase; NestJS's reads `429 Too Many Requests`):

```json
{
  "name": "leyyo.core.TooManyRequestsError",
  "message": "Too Many Requests",
  "params": { "retryAfterSeconds": 10 },
  "status": 429,
  "time": 1796314638445,
  "correlation": "8d488ef6-ccc8-4f4e-bfeb-5dc50b303e04",
  "services": ["nest-vs-leyyo-rate-limit-leyyo"]
}
```

Leyyo, GraphQL (HTTP 429) and WebSocket:

```json
{"errors":[{"message":"Too Many Requests","extensions":{"name":"leyyo.core.TooManyRequestsError","status":429,"params":{"retryAfterSeconds":10},"correlation":"e117d543-dbfd-4909-bac9-698d8e2e97e3"}}]}
{"type":"error","replyTo":"6","data":{"name":"leyyo.core.TooManyRequestsError","message":"Too Many Requests","params":{"retryAfterSeconds":10},"status":429,"time":1796314788010,"correlation":"6f469927-ca1f-4095-9a32-55401786599c","services":["nest-vs-leyyo-rate-limit-leyyo"]}}
```

NestJS, GraphQL (HTTP 200; the answer of this run also carries the stack trace) and WebSocket:

```json
{"errors":[{"message":"ThrottlerException: Too Many Requests","locations":[{"line":1,"column":3}],"path":["stock"],"extensions":{"code":"INTERNAL_SERVER_ERROR","stacktrace":["ThrottlerException: ThrottlerException: Too Many Requests","    at GqlThrottlerGuard.throwThrottlingException (…/@nestjs/throttler/dist/throttler.guard.js:174:15)","…"]}}],"data":null}
{"event":"exception","data":{"status":"error","message":"Internal server error","cause":{"pattern":"stock.read","data":{"bikeId":"bike-000001"}}}}
```

Neither side writes a log line for a refused call, on any transport (nvl-t326).

## What one budget covers

| Question                                                          | Leyyo                                                                                                                                                                                                                                      | NestJS                                                                                                                                                          | Test               |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| One caller on several transports                                  | the limit of every call: **one budget**: 2 HTTP, 2 GraphQL and 1 WebSocket call use the five up, the next call is refused on gRPC, HTTP, GraphQL and WebSocket. `@RateLimit` on each route: a budget per route, so five per transport here | **a budget per handler** (the throttler's key holds the class and the handler): five over HTTP leave the five of GraphQL and the five of WebSocket untouched    | nvl-t327, nvl-t328 |
| Two WebSocket connections of one address                          | one budget: 3 messages on one and 2 on the other, the next is refused on both                                                                                                                                                              | the same                                                                                                                                                        | nvl-t329           |
| Two processes of the service                                      | each process counts on its own: 5 calls to each, 10 in one window, all answered                                                                                                                                                            | the same                                                                                                                                                        | nvl-t330           |
| Two callers behind a trusted proxy, HTTP and GraphQL              | five each, by `X-Forwarded-For`; `CALLER_IP_TRUSTED_PROXIES=loopback`, no code                                                                                                                                                             | five each, by `X-Forwarded-For`; `app.set('trust proxy', 'loopback')` as the Proxies section tells                                                              | nvl-t331           |
| Two callers behind a trusted proxy, WebSocket                     | five each: the forwarded address of the upgrade request                                                                                                                                                                                    | **one budget for both**: the documentation's guard reads `client._socket.remoteAddress`, the proxy's address; the second caller is refused at its first message | nvl-t332           |
| Two callers behind a trusted proxy, gRPC                          | five each: the `x-forwarded-for` metadata                                                                                                                                                                                                  | –                                                                                                                                                               | nvl-t333           |
| A client that changes its own `X-Forwarded-For`, no trusted proxy | no new budget, on HTTP, GraphQL, WebSocket and gRPC                                                                                                                                                                                        | no new budget, on HTTP, GraphQL and WebSocket                                                                                                                   | nvl-t334           |

With the store in memory both sides count per process: a service of N processes behind a load
balancer lets a caller make up to N times the limit (nvl-t330). Both name a shared store for it,
`rateLimiter.useRedis({ client })` on the Leyyo side and a `ThrottlerStorage` of a community
package (the throttler's README lists a Redis one under "Community Storage Providers") on the
NestJS side; neither was run here (see "Not measured").

The per-route form of Leyyo differs from the limit of every call in two things a caller sees
(nvl-t328): the policy in the headers is named `"route"` instead of `"app"`
(`RateLimit-Policy: "route";q=5;w=10`), and a refused GraphQL field is an error of that field in
an HTTP 200 answer, `{"errors":[{…,"path":["stock"],"extensions":{"name":"leyyo.core.TooManyRequestsError","status":429,"params":{"retryAfterSeconds":10},…}}],"data":{"stock":null}}`,
where the limit of every call refuses the whole request with HTTP 429.

## The window

| Question                                                      | Leyyo                                                                                     | NestJS                                                                                                                    | Test     |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------- |
| After the `Retry-After` of the refused call (10 s) has passed | HTTP, GraphQL, WebSocket and gRPC answer again                                            | HTTP, GraphQL and WebSocket answer again                                                                                  | nvl-t335 |
| Five calls, then one 5.5 s later                              | refused with `Retry-After` 5: the ten seconds count from the first call. Answered at 11 s | refused with `Retry-After: 10`: the refused call starts a block of ten seconds. Still refused at 11 s, answered at 16.5 s | nvl-t336 |

So the two limits are not the same limit for a caller that keeps calling: Leyyo's is a fixed
window of ten seconds from the first call, the throttler's default blocks for `blockDuration`
(the `ttl` when it is not set) from the call that went over. Neither is wrong; the `Retry-After`
of each side is true for its own rule (nvl-t336).

## The NestJS recipes outside HTTP

| Row                                                   | HTTP    | GraphQL                                                                                                                                           | WebSocket                                  | gRPC                                                                              | Test             |
| ----------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------- | ---------------- |
| a guard per transport (`main`)                        | limited | limited                                                                                                                                           | limited                                    | not limited                                                                       | nvl-t322 to t325 |
| `ThrottlerGuard` as `APP_GUARD` alone (`global.main`) | limited | **every call fails**: `Cannot read properties of undefined (reading 'ip')`, HTTP 200, an `ERROR [ExceptionsHandler]` line with the stack per call | message 6 refused, `Internal server error` | not limited: 7 of 7 answered                                                      | nvl-t337         |
| `@UseGuards(ThrottlerGuard)` on the gRPC controller   | –       | –                                                                                                                                                 | –                                          | call 6 refused as `UNKNOWN` (2) `Internal server error`, no metadata, no log line | nvl-t338         |

- The documentation says of WebSockets that the "guard cannot be registered with the
  `APP_GUARD`"; the
  global guard does run for the gateway's messages and refuses message 6 (nvl-t337). It reads
  `req.ip` of the WebSocket client, which is `undefined`, so by the source every client counts in
  one budget; with one address on this machine the suite cannot tell that from a count by
  address (inferred from `throttler.guard.js`, not measured).
- The stock guard on a gRPC method counts and refuses (nvl-t338), but as `UNKNOWN`, not
  `RESOURCE_EXHAUSTED`, with nothing that says when to come back, and by the source with the
  tracker `undefined` (the "request" it reads is the message), so every caller of the method
  shares one budget (inferred, not measured). What a gRPC limit takes on NestJS, by reading the
  guard: a third subclass of `ThrottlerGuard` that overrides `handleRequest` as the WebSocket one
  does, takes the caller from the call (`context.switchToRpc()`, the peer of the `ServerUnaryCall`
  or a metadata entry) and throws an `RpcException` with `status.RESOURCE_EXHAUSTED` and the retry
  time in its metadata. It was not built here.

## Code

Lines without blanks and comments. "For the limit" is what a team adds to an application that
already serves the four transports.

| Row                            | For the limit                                                                                                                                                                                                     | Per transport                                                                   |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Leyyo, the limit of every call | 1 new file, 7 lines: `every-call/limit.ts` (6) and its import in `main.ts` (1)                                                                                                                                    | HTTP 0, GraphQL 0, WebSocket 0, gRPC 0                                          |
| Leyyo, the limit of a route    | 1 new file, 12 lines: `per-route/caller.ts` (3), its import (1), and an import and a decorator on each handler (8)                                                                                                | HTTP 2, GraphQL 2, WebSocket 2, gRPC 2                                          |
| NestJS, a guard per transport  | 2 new files, 64 lines: the module (2), the controller (2), `gql-throttler.guard.ts` (17), the resolver (3), the `context` of the GraphQL module with its types (2), `ws-throttler.guard.ts` (35), the gateway (3) | HTTP 2, GraphQL 22, WebSocket 38, gRPC 0 and not limited; 2 shared (the module) |
| Behind a proxy                 | Leyyo 0 lines (`CALLER_IP_TRUSTED_PROXIES`); NestJS 5 lines in the bootstrap for HTTP and GraphQL, and the WebSocket guard would have to read the forwarded header itself                                         |                                                                                 |

The two NestJS guards are the documentation's code typed for `strict` (an interface for the
client, the return type of `getRequestResponse`, `throttler.name ?? 'default'`), so each is a few
lines longer than its listing in the documentation.

The whole applications: Leyyo 16 files, 178 lines for `main` (10 shared files with the generated
numbers module, 102; 6 of the variant, 76) plus the generated `.proto` (13 lines); NestJS 12
files, 161 lines for `main` (5 shared, 52; 7 of the variant, 109) plus the hand-written `.proto`
(12 lines).

## Where NestJS is ahead or equal

- **Equal: headers on GraphQL answers** (since 2026-12-26, nvl-t323). Both tell the caller the
  quota on allowed GraphQL answers, Leyyo with `RateLimit` and `RateLimit-Policy` (since
  `@leyyo/graphql-http` 2.0.36 with `@leyyo/caller-limit` 2.0.28), NestJS with `X-RateLimit-*`;
  both send `Retry-After: 10` on the refused one, and Leyyo also `retryAfterSeconds` inside the
  error. Before, Leyyo sent the headers only on the refused answer (since 2.0.34), and none at all
  before that.
- **Equal: HTTP.** Both refuse call 6 with 429 and `Retry-After: 10`, and both tell the caller
  the quota on the allowed answers (nvl-t322). The field names differ: Leyyo the IETF draft's
  `RateLimit` and `RateLimit-Policy`, NestJS the older `X-RateLimit-*`. Leyyo also sends them on
  the refused answer; NestJS sends `Retry-After` alone there.
- **Equal: a client's own `X-Forwarded-For` buys nothing** without a trusted proxy (nvl-t334), and
  behind one both count HTTP and GraphQL per forwarded address (nvl-t331).
- **Equal: per process.** Both count in memory per process (nvl-t330), and two WebSocket
  connections of one address share a budget on both (nvl-t329).
- **Equal: the window ends.** Both answer again once their `Retry-After` has passed (nvl-t335).
- **Equal: silence.** Neither logs a refused call (nvl-t326).
- **Different, not better or worse:** a budget per handler on NestJS, one for every call or one
  per route on Leyyo (nvl-t327, nvl-t328); a fixed window on Leyyo, a block from the refused call
  on NestJS (nvl-t336). A team that wants one budget for a caller across transports writes a
  `generateKey` on NestJS; one that wants a budget per route writes `@RateLimit` on Leyyo.

## Findings on the Leyyo side

- **Fixed 2026-12-26: rate limit headers on allowed GraphQL answers** (nvl-t323, nvl-t328).
  `@leyyo/caller-limit` says "every counted answer carries the standard headers"; until
  `@leyyo/graphql-http` 2.0.36 an allowed GraphQL answer had no `RateLimit` or `RateLimit-Policy`.
  The limit now writes them into the call's answer headers (`httpAnswerHeaders` of
  `@leyyo/common-http` 2.0.92), which the GraphQL endpoint sends with its answer, as the HTTP
  server does. A field refused by its route's limit answers 200 with `a=0` and no `Retry-After`.
- **Two answers for the same refusal on GraphQL**: HTTP 429 with the limit of every call, HTTP 200
  with `data: { stock: null }` with `@RateLimit` on the resolver (nvl-t323, nvl-t328).
- **The reason phrase of the status line is the error's name**: `HTTP/1.1 429
leyyo.core.TooManyRequestsError` (nvl-t322). Harmless for clients that read the code.
- **No metadata for the limit on gRPC**: the retry time is only inside `grpc-status-details-bin`
  (nvl-t325); a client has to decode the `ErrorInfo` to back off.
- **Lint against the README's idiom**: a handler declared to return its DTO class
  (`read(input): StockDto { return { … } }`) fails the repository's lint with
  `This object literal is used where an instance of class StockDto is expected`
  (`@typescript-eslint/no-unsafe-class-instance-assignment`); the handlers return an interface
  (`StockRecord`) instead. The same rule fired on the NestJS handlers that return the GraphQL
  model class.

## Not measured

- A shared store: `rateLimiter.useRedis(...)` of `@leyyo/caller-limit` and a Redis
  `ThrottlerStorage` on NestJS need a Redis server; no container was used. Whether N processes
  then count together was not run on either side.
- A community package for the NestJS row: none was run. The store packages need Redis, and no
  community guard for gRPC was looked for beyond the throttler's own documentation.
- Whether the global `ThrottlerGuard` on WebSocket and the stock guard on gRPC count every caller
  in one budget: read from the source, not measured (one address on this machine).
- Counting by something other than the address (`by: 'user'`, `'client'`, `'session'` or a
  function on Leyyo; `getTracker` on NestJS), several limits at once (named throttlers; an app and
  a route limit together), slowing down (`delayAfter`), `@SkipThrottle()`, `bucket`, IPv6 prefixes.
- Streams: gRPC streaming methods, GraphQL subscriptions, Socket.IO, Fastify, Mercurius,
  `@leyyo/grpc-connect`.
- Timings and the cost of the limiter per call.
- The root `npm run check` was not run: other topics were being written in the same checkout.
