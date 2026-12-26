# Idempotency: the same POST twice

A customer of the Velo web shop pays for an order, the answer is lost on the way, and the app
sends `POST /charges` again. The topic measures what the second request does with an
`Idempotency-Key` header: one charge or two, and what the caller gets back (nvl-64). Each side is
one application built with its own compiler settings and started from `dist/` as a real process;
the suite is the caller, and the application counts every charge that reached its payment
provider (`GET /ledger`), so a double charge reads `charges: 2`.

```sh
npm test -w @leyyo/nest-vs-leyyo-idempotency
```

The rows keep their keys in the memory of the process, the default of both packages in
development, and need no container. **A store in memory does not protect a service of several
pods, on either side** (nvl-t573). The shared store of "Two pods on one store" (nvl-t1133) needs
`ly-postgres` and its `SQL_POSTGRES_*` variables; without `SQL_POSTGRES_HOST` it is skipped.

Tested (2026-12-04): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/core`, `@nestjs/common` and
`@nestjs/platform-express` 12.6.3, `@nestjs/idempotency` 0.0.4, `@nestjs/jwt` 12.0.5,
class-validator 0.15.1; `@leyyo/core` 2.0.167, `@leyyo/server` 2.0.77 on `@leyyo/server-node`
2.0.22, `@leyyo/common-http` 2.0.67, `@leyyo/caller` 2.0.16, `@leyyo/caller-idempotency` 0.1.12,
`@leyyo/lock` 0.1.7, `@leyyo/caller-testing` 0.1.5, `@leyyo/lock-testing` 0.1.4,
`@leyyo/security` 2.0.31 with `@leyyo/security-jwt` 2.0.19.
Re-run (2026-12-07) after the record stores moved out of `@leyyo/entity`: `@leyyo/caller-idempotency`
0.1.14, `@leyyo/lock` 2.0.1 and `@leyyo/lock-testing` 2.0.0; every test passed as before.
Re-run (2026-12-11) on `@leyyo/core` 2.0.191, `@leyyo/server` 2.0.94 on `@leyyo/server-node` 2.0.26,
`@leyyo/common-http` 2.0.71, `@leyyo/caller` 2.0.17, `@leyyo/caller-idempotency` 0.1.15, `@leyyo/lock`
2.0.4, `@leyyo/security` 2.0.35 with `@leyyo/security-jwt` 2.0.20; the NestJS packages as before.
The store convention of Leyyo changed (`idempotency.use` and `locks.use` are gone, the memory
stores moved into the packages and are made when nothing is attached), so the Leyyo application
attaches nothing now and uses neither test kit; nvl-t574 and nvl-t575 were rewritten for it, and
the other thirteen tests passed as before.
Re-run (2026-12-11, later) on `@leyyo/core` 2.0.194, `@leyyo/server` 2.0.96 on `@leyyo/server-node`
2.0.27 and `@leyyo/caller-idempotency` 0.1.16, whose start check resolves the lock store too: both
memory stores are made, warned about and refused at the start, the locks first, and the
application that stated one reason of the two no longer starts (it started and answered 500 to
every call with a key). nvl-t574 and nvl-t575 were rewritten for it; the other thirteen tests
passed as before.
Re-run (2026-12-11, evening) on `@leyyo/core` 2.0.196, `@leyyo/server` 2.0.98 and
`@leyyo/caller-idempotency` 0.1.17, whose start check looks at both stores before either stops
the start: the keys are checked, warned about and refused first, then the locks, and a start that
lacks both reasons fails once, on one `MultipleError` that carries both refusals. nvl-t574 and
nvl-t575 were rewritten for it; the other thirteen tests passed as before.
Re-run (2026-12-12) on `@leyyo/core` 2.0.216, `@leyyo/server` 2.0.105, `@leyyo/common-http`
2.0.74, `@leyyo/caller-idempotency` 0.1.18 and `@leyyo/lock` 2.0.5: the log of the start refused
for both stores lists the two refusals as causes of their own, each with its code and its fix
(since `@leyyo/core` 2.0.211), and every fix leads with the one line for a single pod (since
`@leyyo/lock` 2.0.5 and `@leyyo/caller-idempotency` 0.1.18). nvl-t575 was rewritten for it.

Run again on the NestJS side (2026-12-25, nvl-1065): `@nestjs/core`, `@nestjs/common` and
`@nestjs/platform-express` 12.7.6, `@nestjs/idempotency` 1.0.1 (its first stable version),
`@nestjs/jwt` 12.0.6.

## Who has the feature

Both frameworks have it as a package of their own, for any route, and both packages are below
1.0.

| Side                    | Package                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| NestJS, as documented   | **`@nestjs/idempotency` 0.0.4** (first published 2026-09-25; `github.com/nestjs/idempotency`, the maintainers of `@nestjs/core`). The chapter "Idempotency keys" of the documentation (`docs.nestjs.com/reliability/idempotency`) is its tutorial, and the README of the installed `@nestjs/core` 12.6.3 lists it (`Idempotency keys`, line 77). `IdempotencyModule.forRoot()` once, `@Idempotent()` on a route, a GraphQL mutation or a microservice handler. The task of this topic expected no such feature in NestJS; that is out of date                                                                                                                                                                                                                                  |
| NestJS, written by hand | what a team wrote before that package, and still writes without it: one interceptor from the Interceptors chapter with a `Map` (`nest/src/hand/idempotency.interceptor.ts`, 46 lines)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| NestJS, community       | `@node-idempotency/nestjs` 1.0.9 (the most downloaded one, 18,622 in the week to 2026-12-02, last published 2025-10-26) **does not install next to NestJS 12**: its peer range is `@nestjs/common@"^9.0.0 \|\| ^10.3.8 \|\| ^11.0.0"`, `npm install` stops with `ERESOLVE unable to resolve dependency tree`. See "The community row"                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Leyyo                   | **`@leyyo/caller-idempotency` 0.1.18** (`caller-mono/workspaces/idempotency`, marked "Stability: experimental"): `@Idempotent()` on any route of `@leyyo/server`, and on a job of `@leyyo/queue` or a message of `@leyyo/broker`. The answers are kept in a store named `main` and the running calls are held by `@leyyo/lock` (its peer dependency). With nothing attached both are made in memory: in `development` and `test` with a developer warning, elsewhere only with a stated reason. Durable stores are shipped as setups: `IdempotencyRecords.create().configure({ store: 'main' }).attach()` of `@leyyo/caller-idempotency-records` and `LockRecords` of `@leyyo/lock-records` on the record stores (nine databases), `LockCache` of `@leyyo/lock-cache` on Redis |

So Leyyo has idempotency for every route, not only in payment. What the other Leyyo packages do
with the word is something else (read, not measured here):

| Package                                                | What it does                                                                                                                                                                                                                                            | Where                                                                   |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `@leyyo/payment` and its drivers                       | the **outgoing** side: `create`, `checkout`, `capture`, `cancel` and `refund` send a key to the provider in the provider's own form (`Idempotency-Key` of Stripe, `PayPal-Request-Id`, …), and a failed call carries the key in `params.idempotencyKey` | `payment-mono/docs/design.md` decision 6, `workspaces/base/src/base.ts` |
| `@leyyo/http`                                          | the client retries `GET`, `HEAD`, `PUT`, `DELETE` and `OPTIONS` by default; a `POST` is tried again only when the request names `retry: { methods: ['POST'] }`, with its own `Idempotency-Key` header                                                   | `http-mono/workspaces/base/README.md`, "retry"                          |
| `@leyyo/core`, `@leyyo/server`                         | `X-Idempotency-Key` is renamed to `Idempotency-Key` before the middleware runs                                                                                                                                                                          | `common-mono/workspaces/core/src/asl/header-aliases.ts`                 |
| `@leyyo/app-bulk`, `@leyyo/websocket-live`             | `idempotency-key` is one of the headers an entry of a bulk request or a live call may set itself                                                                                                                                                        | their READMEs, `BULK_ENTRY_HEADERS`, `WS_LIVE_CALL_HEADERS`             |
| `@leyyo/webhook-receiver`                              | a 24-hour dedupe of received events by their id; its README says "handlers must be idempotent"                                                                                                                                                          | `webhook-mono/workspaces/receiver/README.md`                            |
| `@leyyo/file`                                          | `save` with the same `idempotencyKey` answers the same file                                                                                                                                                                                             | `file-mono/workspaces/base/README.md`                                   |
| `@leyyo/protect`, `@leyyo/cache`, `@leyyo/lock` itself | nothing of their own: `@leyyo/caller-idempotency` uses the first for `@Pii` fields of kept answers and the last for the running call; there is no Redis store for the answers ("never a cache only", its README)                                        | `caller-mono/workspaces/idempotency/README.md`, "Stores"                |

## The rows

| Row                     | Entry point            | What is written                                                                                                                                                                                     |
| ----------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo                   | `leyyo` `main`         | `@Idempotent()` on `POST /charges` and `POST /refunds`, `@Idempotent({ required: true })` on `POST /payments`; no store attached, so the package makes its memory store (and `@leyyo/lock` its own) |
| NestJS, as documented   | `nest` `main`          | `IdempotencyModule.forRoot(...)`, the same three routes with `@Idempotent()` and `@Idempotent({ required: true })`; the default `InMemoryIdempotencyStore`                                          |
| NestJS, written by hand | `nest` `hand.main`     | `@UseInterceptors(IdempotencyInterceptor)` on the controller of `POST /charges` and `POST /refunds`                                                                                                 |
| Leyyo, signed in        | `leyyo` `secured.main` | the same `@Idempotent()`, every route behind `@leyyo/security` with the `jwt` scheme                                                                                                                |
| NestJS, signed in       | `nest` `scoped.main`   | the `AuthGuard` of the authentication chapter and `scope: (req) => req.user?.sub`, as the tutorial writes it                                                                                        |
| NestJS, scope forgotten | `nest` `unscoped.main` | the same without the `scope` option                                                                                                                                                                 |

The row "Leyyo, store forgotten" (`no-store.main`) is gone: since `@leyyo/caller-idempotency`
0.1.15 an application without a store is `main` itself.

The handler is the same on every row: it waits 400 ms for the payment provider, books the charge
and answers `{ id, orderId, amountCents }` with 201. `POST /ledger/provider` makes the provider
decline (402) or fail (500) the next charge.

## The same POST again

| Scenario                                                              | Leyyo                                                                                                                                                               | NestJS, as documented                                                                                            | NestJS, written by hand                               | Test     |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | -------- |
| the same POST twice, one key                                          | one charge; the second answer is the first again: 201, the same body, `Idempotent-Replayed: true`, `Idempotency-Key: pay-1`, `Cache-Status: leyyo-idempotency; hit` | one charge; 201, the same body, `Idempotent-Replayed: true`                                                      | one charge; 201, the same body, nothing marks it      | nvl-t562 |
| two requests at once, one key                                         | one charge; the other is 409 `leyyo.caller.IdempotencyKeyRunningError` with `Retry-After: 1`; after that second the key answers the first result                    | one charge; the other is 409 `IDEMPOTENCY_KEY_IN_USE` with `Retry-After: 1`; the same afterwards                 | one charge; the other is 409 without `Retry-After`    | nvl-t563 |
| the same key, another body                                            | 422 `leyyo.caller.IdempotencyKeyReusedError`, no charge                                                                                                             | 422 `IDEMPOTENCY_KEY_REUSED`, no charge                                                                          | 422, no charge                                        | nvl-t564 |
| the same key, the same body with its fields in another order          | the same request: the first answer again                                                                                                                            | the same request: the first answer again                                                                         | **422**: `JSON.stringify` of the body is another text | nvl-t564 |
| the first request failed with 500 before the card was charged         | the key is free; the retry runs and charges once                                                                                                                    | the same                                                                                                         | the same                                              | nvl-t565 |
| the first request failed with 500 **after** the card was charged      | the key is free, **the retry charges a second time**                                                                                                                | the same: **a second charge**                                                                                    | the same: **a second charge**                         | nvl-t566 |
| the handler refused the first request with 402 (card declined)        | the 402 is kept and answered again with `Idempotent-Replayed: true`; the handler does not run again                                                                 | the same                                                                                                         | nothing is kept: the retry runs and charges           | nvl-t567 |
| the first request failed validation; then the corrected body, one key | 422 `leyyo.core.ValidationError` both times, **not kept**; the corrected body runs under the same key and charges                                                   | 400 kept and answered again with `Idempotent-Replayed: true`; the corrected body is 422 `IDEMPOTENCY_KEY_REUSED` | 400 both times, not kept; the corrected body runs     | nvl-t568 |

The bodies of the refusals, as answered.

Leyyo (the status line reads `409 leyyo.caller.IdempotencyKeyRunningError`):

```json
{"name":"leyyo.caller.IdempotencyKeyRunningError","message":"A request with this idempotency key is still running","params":{"retryAfterSeconds":1},"status":409,"time":1796320428845,"correlation":"f8b1a0a9-db87-4701-aaf1-6df8445ab18f","services":["nest-vs-leyyo-idempotency-leyyo"]}
{"name":"leyyo.caller.IdempotencyKeyReusedError","message":"The idempotency key was used with another request","params":{},"status":422,"time":1796320429253,"correlation":"1880a23e-354a-4455-9175-91d98b90aa6a","services":["nest-vs-leyyo-idempotency-leyyo"]}
```

NestJS, as documented:

```json
{"statusCode":409,"error":"Conflict","code":"IDEMPOTENCY_KEY_IN_USE","message":"A request with this idempotency key is still being processed."}
{"statusCode":422,"error":"Unprocessable Entity","code":"IDEMPOTENCY_KEY_REUSED","message":"This idempotency key was already used for a different request."}
```

Two rows need a word:

- **A 500 after the charge** (nvl-t566) is the gap both packages leave by design: a 5xx frees the
  key, so that a failure before the side effect can be tried again, and neither can know that the
  card was already charged. The NestJS chapter names the gap and three ways to close it (a key for
  the provider derived from the user and the idempotency key, `storeIf` to keep a 5xx of that
  handler, a transactional outbox). The README of `@leyyo/caller-idempotency` says since 0.1.12
  that "a retry after a failure that came after a side effect runs it again; keep such work
  behind an outbox or make it idempotent itself". Each has an option that keeps the 5xx of a
  route: `@Idempotent({ keepServerErrors: true })` (since `@leyyo/caller-idempotency` 0.1.21) and
  `@Idempotent({ storeIf: () => true })`; with it the retry gets the 500 again and the card is
  charged once, on both (`POST /charges/kept`, nvl-t1136).
- **A validation error** (nvl-t568) is the one place where the two packages answer a caller
  differently. In NestJS the pipes run inside the interceptor, so the 400 belongs to the key: a
  client that corrects its body has to send a new key. In Leyyo the input is validated before
  `@Idempotent` takes the key, so nothing is kept and the corrected body runs under the old key.
  The README of `@leyyo/caller-idempotency` says so since 0.1.12: "An input that fails its checks
  […] is refused before `@Idempotent` runs, so it is not kept".

## The key

| Scenario                                               | Leyyo                                                    | NestJS, as documented                                                                                | NestJS, written by hand                                                      | Test     |
| ------------------------------------------------------ | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------- |
| no key, the same POST twice                            | two charges                                              | two charges                                                                                          | two charges                                                                  | nvl-t569 |
| no key on a route marked `required: true`              | 400 `leyyo.caller.IdempotencyKeyMissingError`, no charge | 400 `IDEMPOTENCY_KEY_REQUIRED`, no charge                                                            | no such option                                                               | nvl-t569 |
| a key of 256 characters                                | 400 `leyyo.caller.IdempotencyKeyInvalidError`            | 400 `IDEMPOTENCY_KEY_INVALID`                                                                        | –                                                                            | nvl-t570 |
| an empty key (`Idempotency-Key:`)                      | 400 `leyyo.caller.IdempotencyKeyInvalidError`            | **no key**: the request runs and charges (400 `IDEMPOTENCY_KEY_REQUIRED` on a `required` route)      | –                                                                            | nvl-t570 |
| the quoted form of the IETF draft, `"pay-1"`           | the same key as `pay-1`                                  | the same key as `pay-1`                                                                              | –                                                                            | nvl-t570 |
| the key in `X-Idempotency-Key`                         | read as the key: the first answer again                  | **no key**: the request runs and charges again (the `header` option names one header)                | –                                                                            | nvl-t570 |
| the key of a charge on another route (`POST /refunds`) | a key belongs to its route: the refund is made           | a key belongs to the caller; the URL is part of the request: 422 `IDEMPOTENCY_KEY_REUSED`, no refund | **the stored charge is answered for the refund**, 201, and no refund is made | nvl-t571 |

`required` and the two errors of a missing or a wrong key, as answered:

```json
{"name":"leyyo.caller.IdempotencyKeyMissingError","message":"The Idempotency-Key header is required","params":{"header":"Idempotency-Key"},"status":400,…}
{"name":"leyyo.caller.IdempotencyKeyInvalidError","message":"The Idempotency-Key header is not a valid idempotency key","params":{"header":"Idempotency-Key","maxKeyLength":255},"status":400,…}
{"statusCode":400,"error":"Bad Request","code":"IDEMPOTENCY_KEY_REQUIRED","message":"An idempotency key is required for this operation."}
{"statusCode":400,"error":"Bad Request","code":"IDEMPOTENCY_KEY_INVALID","message":"The idempotency key must be 1 to 255 printable ASCII characters."}
```

## The store, the lifetime and whose key it is

| Scenario                                                   | Leyyo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | NestJS, as documented                                                                                                                                                                                    | NestJS, written by hand                        | Test     |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | -------- |
| the lifetime of a key                                      | 24 hours by default (`CALLER_IDEMPOTENCY_TTL_MS`, or `ttlMs` of a route); set to 2 s by the environment, no code: after it the same POST charges again                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 24 hours by default (`ttl` of the module or of a route; the module reads no environment); set to 2 s by an option the application reads from its own variable: charges again after it                    | no lifetime in the map: the first result still | nvl-t572 |
| the process restarts                                       | the key is gone: the same POST runs again                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | the same                                                                                                                                                                                                 | the same                                       | nvl-t573 |
| a second process of the service                            | does not know the key of the first: runs it too                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | the same                                                                                                                                                                                                 | the same                                       | nvl-t573 |
| no store set up, in development                            | **starts** (since `@leyyo/caller-idempotency` 0.1.15; from 0.1.12 to 0.1.14 the start failed with `leyyo.caller.idempotency.no-store`): the packages make their memory stores. The start logs two developer warnings before the server listens, `leyyo.caller.idempotency.memory` and then `leyyo.lock.memory` (the other order on 0.1.16), each naming the store to attach (since 0.1.16; before, the lock store was made, and its warning logged, at the first call with a key). The calls log nothing more; the key is kept and replayed                                                                                                                                                                                                                                                                                                                                                                                                                  | nothing to forget either: the in-memory store is the default, and the start logs `IdempotencyStorage: InMemoryIdempotencyStore (the default: state is lost on restart and not shared between instances)` | –                                              | nvl-t574 |
| the keys in memory, in production                          | **refuses to start** under `DEPLOY_ENV=production` (since 0.1.15; a `warn` line and a running application before): the process exits with 1 and the server never listened. Since 0.1.17 the one failed start names both memory stores: a `leyyo.core.LifecycleHookError` ("verify hook IdempotencyHost.check failed") caused by one `leyyo.core.MultipleError`, "The stores of idempotency cannot start". Since `@leyyo/core` 2.0.211 the log lists its two refusals after it as causes of their own, the keys and then the locks, each with its code (`leyyo.caller.idempotency.memory-refused`, `leyyo.lock.memory-refused`) and its fix naming its variable (`CALLER_IDEMPOTENCY_MEMORY_REASON='one pod'`, `LOCK_MEMORY_REASON='one pod'`) and the shared store for several pods (on 2.0.196 they stood in the stack by their messages only, with no code and no fix; on 0.1.16 this start named the locks alone, with the fix; on 0.1.15 the keys alone) | **refuses to start** under `NODE_ENV=production` and names the interface to implement and `allowInMemoryStorage: true`                                                                                   | –                                              | nvl-t575 |
| the keys in memory, in staging, or with no environment set | **refuses to start** as in production: every environment but `development` and `test` (`DEPLOY_ENV=staging`: "in memory in staging"; nothing set: production, and one `warn` line says that `DEPLOY_ENV` is not set)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | **starts on memory**: only the text `production` in `NODE_ENV` refuses (`NODE_ENV=staging`, `NODE_ENV` not set); the `LOG` line of the default store is all that says so                                 | –                                              | nvl-t575 |
| memory in production on purpose                            | starts with a reason for each of the two memory stores, by the environment with no code (`CALLER_IDEMPOTENCY_MEMORY_REASON`, `LOCK_MEMORY_REASON`) or in code (`attachMemory('main', { memory: { reason } })`, read, not run); each reason is logged once as a `warn` line at the start (`leyyo.caller.idempotency.memory.exception`, then `leyyo.lock.memory.exception`), and the calls log nothing more. The refused start prints both lines to set, one per store (see the row above)                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | starts with `allowInMemoryStorage: true`, one option in code that takes no reason; the log has the same `LOG` line as in development                                                                     | –                                              | nvl-t575 |
| the same with one reason of the two                        | **refuses to start**, exit code 1, on the store without a reason (since 0.1.16), after the `warn` line of the reason that was stated: `leyyo.lock.memory-refused` with the reason of the keys alone, `leyyo.caller.idempotency.memory-refused` with the reason of the locks alone, each a `leyyo.core.DeveloperError` with its code and its fix. With 0.1.15 the reason of the keys alone started, and every call with a key answered 500                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | no second store: the lock is in the one store, there is nothing to half-do                                                                                                                               | –                                              | nvl-t575 |
| two signed-in customers send the same key and body         | each is charged, each key is the customer's own, **with no code**: the key is scoped by `caller.userId` of the verified token                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | with `scope: (req) => req.user?.sub`: the same. **Without the option the second customer gets the receipt of the first** and is not charged; a `WARN` line names the option                              | –                                              | nvl-t576 |

The default lifetimes are read from `CallerIdempotencyConfig` (`ttlMs = 86_400_000`) and from the
reference of the NestJS chapter (`ttl`, `'24h'`), not waited for.

What the two sides write when the setup is not right:

```text
Leyyo, nothing attached, in development (nvl-t574); both at the start:
{"level":"warn","logger":"leyyo.core.DeveloperWarning","message":"developer warning","error":{"name":"DeveloperWarning","code":"leyyo.caller.idempotency.memory","address":"https://leyyo.dev/e-leyyo.caller.idempotency.memory/","group":"developer","message":"The idempotency store main keeps its keys in memory","params":{"name":"main","hint":"A memory store is lost on a restart and not shared by the pods, so a retry that reaches another pod runs again; outside development and test it needs a reason.","fix":"Attach a store: IdempotencyRecords.create('main').configure({ store: 'main' }).attach() of @leyyo/caller-idempotency-records."}},…
{"level":"warn","logger":"leyyo.core.DeveloperWarning","message":"developer warning","error":{"name":"DeveloperWarning","code":"leyyo.lock.memory","address":"https://leyyo.dev/e-leyyo.lock.memory/","group":"developer","message":"The locks of main are held in memory","params":{"locks":"main","hint":"A memory store holds the locks of one process: pods never exclude each other; outside development and test it needs a reason.","fix":"Attach a store: LockRecords.create('main').configure({ store: 'main' }).attach() of @leyyo/lock-records, or LockCache.create('main').configure({ cache: 'main' }).attach() of @leyyo/lock-cache."}},…

Leyyo, production on memory, at the start (nvl-t575); the process exits with 1. The two refusals follow the MultipleError as causes, each with its code and its fix:
{"level":"error","logger":"leyyo.core.Lifecycle","message":"application start failed","fields":{"durationMs":23},"error":{"name":"leyyo.core.LifecycleHookError","message":"verify hook IdempotencyHost.check failed","params":{"stage":"verify","target":"IdempotencyHost","member":"check"},"stack":…,"causes":[{"name":"leyyo.core.MultipleError","message":"The stores of idempotency cannot start"},{"name":"leyyo.core.DeveloperError","code":"leyyo.caller.idempotency.memory-refused","message":"The idempotency store main would keep its keys in memory in production","params":{…,"fix":"For an application that runs one pod, state why memory is fine; one line is enough:\nCALLER_IDEMPOTENCY_MEMORY_REASON='one pod'\n(or idempotency.attachMemory('main', { memory: { reason: 'one pod' } })). With several pods, attach a shared store: IdempotencyRecords.create('main').configure({ store: 'main' }).attach()."}},{"name":"leyyo.core.DeveloperError","code":"leyyo.lock.memory-refused","message":"The locks of main would be held in memory in production","params":{…,"fix":"For an application that runs one pod, state why memory is fine; one line is enough:\nLOCK_MEMORY_REASON='one pod'\n(or locks.attachMemory('main', { memory: { reason: 'one pod' } })). With several pods, attach a shared store: LockRecords.create('main').configure({ store: 'main' }).attach()."}}]},…

Leyyo, production on memory with both reasons (nvl-t575); both at the start:
{"level":"warn","logger":"leyyo.core.DeveloperWarning","message":"developer warning","error":{"name":"DeveloperWarning","code":"leyyo.caller.idempotency.memory.exception",…,"message":"The idempotency store main keeps its keys in memory in production","params":{"name":"main","environment":"production","reason":"one pod, a demo shop"}},…
{"level":"warn","logger":"leyyo.core.DeveloperWarning","message":"developer warning","error":{"name":"DeveloperWarning","code":"leyyo.lock.memory.exception",…,"message":"The locks of main are held in memory in production","params":{"locks":"main","environment":"production","reason":"one pod, a demo shop"}},…

Leyyo, production with the reason of the locks only, at the start, after the warn line of that reason (nvl-t575); the process exits with 1:
{"level":"error","logger":"leyyo.core.Lifecycle","message":"application start failed","fields":{"durationMs":24},"error":{"name":"leyyo.core.DeveloperError","code":"leyyo.caller.idempotency.memory-refused","address":"https://leyyo.dev/e-leyyo.caller.idempotency.memory-refused/","group":"developer","message":"The idempotency store main would keep its keys in memory in production","params":{"name":"main","environment":"production","hint":"A memory store is lost on a restart and not shared by the pods, so it runs outside development and test only with a stated reason.","fix":"For an application that runs one pod, state why memory is fine; one line is enough:\nCALLER_IDEMPOTENCY_MEMORY_REASON='one pod'\n(or idempotency.attachMemory('main', { memory: { reason: 'one pod' } })). With several pods, attach a shared store: IdempotencyRecords.create('main').configure({ store: 'main' }).attach()."},"stack":…

Leyyo, production with the reason of the keys only, at the start, after the warn line of that reason (nvl-t575); the process exits with 1:
{"level":"error","logger":"leyyo.core.Lifecycle","message":"application start failed","fields":{"durationMs":22},"error":{"name":"leyyo.core.DeveloperError","code":"leyyo.lock.memory-refused","address":"https://leyyo.dev/e-leyyo.lock.memory-refused/","group":"developer","message":"The locks of main would be held in memory in production","params":{"locks":"main","environment":"production","hint":"A memory store holds the locks of one process, so two pods take the same key at once; it runs outside development and test only with a stated reason (one pod, a demo).","fix":"For an application that runs one pod, state why memory is fine; one line is enough:\nLOCK_MEMORY_REASON='one pod'\n(or locks.attachMemory('main', { memory: { reason: 'one pod' } })). With several pods, attach a shared store: LockRecords.create('main').configure({ store: 'main' }).attach()."},"stack":…

NestJS, production without a store, at the start (nvl-t575):
Error: IdempotencyStorage: no IdempotencyStore is registered, and NODE_ENV is "production": in memory, idempotency records would be lost on restart and not shared between instances. Implement IdempotencyStore in a provider that injects IdempotencyStorage and calls `storage.registerSource(this)` in its constructor, or set `allowInMemoryStorage: true` in the IdempotencyModule options to run in memory anyway.

NestJS, signed-in callers without `scope` (nvl-t576; the chapter says it is logged once for each handler):
WARN [IdempotencyModule] SecuredChargesController.charge was called by a signed-in user (req.user is set), but no `scope` applies to http calls, so all users share one key namespace: a request that reuses another user's key gets that user's stored response. Set `scope`, for example `scope: (req) => req.user.id`, or `scope: false` if keys are unique across users on purpose.
```

Since `@leyyo/core` 2.0.278 both carry a `hint` in their params as well: the reason is taken as
given and cannot be checked, and what a memory store loses (a restart, a second pod; nvl-t575).

## What is checked for you, and what breaks silently when forgotten

| Step                                       | Leyyo                                                                                                                                                                                                                                                                                                                                                                                                                                                | NestJS, as documented                                                                                                                                |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| mark the route                             | forgotten: the route runs twice, nothing says so (as on every row, nvl-t569 shows a request without protection)                                                                                                                                                                                                                                                                                                                                      | the same                                                                                                                                             |
| attach a store                             | nothing to attach in development; forgotten for production: the start fails and names both memory stores in one error, each with its code and its fix (nvl-t575; both in one start since `@leyyo/caller-idempotency` 0.1.17, with their codes and fixes since `@leyyo/core` 2.0.211; one store per failed start, with its fix, on 0.1.15 and 0.1.16)                                                                                                 | nothing to attach in development; forgotten for production: the start fails (nvl-t575)                                                               |
| state the environment                      | forgotten (`DEPLOY_ENV` not set, or `staging`): the start fails as in production (nvl-t575)                                                                                                                                                                                                                                                                                                                                                          | forgotten (`NODE_ENV` not set, or anything but `production`): **the application runs on the in-memory store**; only a `LOG` line names it (nvl-t575) |
| attach the lock store, or state its reason | forgotten: the start fails with `leyyo.lock.memory-refused` and its fix, alone when the keys have a reason, as a cause of the one `MultipleError` when they have none (nvl-t575; since 0.1.16, both in one error since 0.1.17. With 0.1.15 and a reason for the keys the start passed and **every call with a key answered 500**). Forgotten next to a durable store of the keys: read as the same check (`locks.get()` in the verify hook), not run | no lock store of its own                                                                                                                             |
| keep the keys of two users apart           | done from the caller's identity, nothing to write (nvl-t576)                                                                                                                                                                                                                                                                                                                                                                                         | forgotten: **one user gets another user's stored answer**; a warning in the log, and the request still answers (nvl-t576)                            |
| make the client send a key                 | `required: true`, else a request without a key is unprotected (nvl-t569)                                                                                                                                                                                                                                                                                                                                                                             | the same; an empty header counts as no key (nvl-t570)                                                                                                |
| a failure after the side effect            | silent on both by default: the retry runs again (nvl-t566); one option keeps the 5xx on both (nvl-t1136)                                                                                                                                                                                                                                                                                                                                             | silent on both; the chapter tells what to do                                                                                                         |

## Code

Lines without blanks and comments that exist only for idempotency, on the three routes of `main`.

| Row                     | Files                                                                                                                     | Lines | Packages added                                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------- |
| NestJS, as documented   | `app.module.ts` (the import, `IdempotencyModule.forRoot()`), `charges.controller.ts` (the import, three decorators)       | 6     | `@nestjs/idempotency`                                                                                                 |
| Leyyo                   | `charges.controller.ts` (the import, three decorators)                                                                    | 4     | `@leyyo/caller-idempotency` (`@leyyo/lock` and `@leyyo/protect` are its peer dependencies; npm installs them with it) |
| NestJS, written by hand | `idempotency.interceptor.ts` (46), the controller (the import, `@UseInterceptors`), the module (the import, the provider) | 50    | none                                                                                                                  |

- The NestJS row of the suite has four lines more, to read the lifetime from `IDEMPOTENCY_TTL_MS`
  for nvl-t572 and `allowInMemoryStorage` from `IDEMPOTENCY_IN_MEMORY` for nvl-t575; Leyyo reads
  `CALLER_IDEMPOTENCY_*` and `LOCK_MEMORY_REASON` itself.
- Before `@leyyo/caller-idempotency` 0.1.15 the Leyyo row was 11 lines: a `shop/stores.ts` of 6
  lines attached the memory stores of two test kits (`@leyyo/caller-testing`,
  `@leyyo/lock-testing`), which the application no longer uses.
- The signed-in rows: Leyyo adds nothing for idempotency; NestJS adds the `scope` option, one line
  and a type import.
- The 46 lines by hand keep an answer per key, refuse a running key and another body. They have no
  lifetime, no scope, no route in the key, no kept errors, no header on a replay and a
  `JSON.stringify` for the body; each of these is a row above where the hand-written column
  differs.

## The community row

`@nestjs/idempotency` is the documented way, so a community package is no longer what the
documentation or common practice points to. The registry was checked for one all the same
(2026-12-03, run in a scratch folder with `@nestjs/common` and `@nestjs/core` 12.6.3, not part of
the suite):

```text
$ npm install @node-idempotency/nestjs
npm error code ERESOLVE
npm error ERESOLVE unable to resolve dependency tree
npm error Found: @nestjs/common@12.6.3
npm error Could not resolve dependency:
npm error peer @nestjs/common@"^9.0.0 || ^10.3.8 || ^11.0.0" from @node-idempotency/nestjs@1.0.9
```

`@nathapp/nestjs-idempotency` 4.12.0 names NestJS 12 in its peer range and installs (1,598
downloads in that week, one maintainer, with its peer `@nathapp/nestjs-common` 51 packages);
`@nestjs-redisx/idempotency` 1.14.0 needs Redis. Neither was run.

## Where NestJS is ahead or equal

- **Equal on the retry itself**: one charge for the same POST twice and for two at once, 409 with
  `Retry-After: 1` for the request that lost, 422 for another body, field order ignored, a 500
  frees the key, a 4xx of the handler is kept (nvl-t562 to nvl-t567), `required` (nvl-t569), the
  limit of 255 characters and the quoted key (nvl-t570), 24 hours by default.
- **Equal: nothing to set up in development** (was: NestJS ahead, 6 lines against 11). Both keep
  the keys in memory by default and say so at the start, NestJS in a `LOG` line, Leyyo in two
  developer warnings, one for the keys and one for the locks (nvl-t574). Leyyo is 4 lines and one package now, NestJS 6 lines and one
  package; the two lines of difference are the module import and `IdempotencyModule.forRoot()`.
  From 0.1.12 to 0.1.14 Leyyo refused to start without a store, and before that the first
  request with a key answered 500.
- **Equal: the memory store in production stops the start** (was: NestJS ahead, Leyyo warned and
  started). Both refuse to start (nvl-t575). **Equal on what the refusal says** (was: NestJS
  ahead on `@leyyo/core` 2.0.196, when the Leyyo refusal named both stores and neither way out):
  NestJS names the interface to implement and `allowInMemoryStorage: true`; the Leyyo refusal
  lists both stores as causes, each with its code and a fix that gives the one line for a single
  pod (`CALLER_IDEMPOTENCY_MEMORY_REASON='one pod'`, `LOCK_MEMORY_REASON='one pod'`) and the shared
  store for several pods (nvl-t575).
- **Ahead: one store, one switch.** `allowInMemoryStorage: true` is all a NestJS application on
  memory needs in production, and the one refusal names it. Leyyo has two memory stores, the
  keys and the locks, each with its own reason: still two settings against one, though since
  `@leyyo/core` 2.0.211 the one failed start prints both, so a team learns what to set in one
  start (on 2.0.196 the two refusals stood in the stack with no code, no fix and neither
  variable). Gone since 0.1.16: with the reason of the keys alone the application started and
  answered 500 to every call with a key; it does not start now (nvl-t575).
- **Equal: the failure after the side effect has an option on both**, `keepServerErrors` and
  `storeIf` of the route (nvl-t1136, run on both since 2026-12-26; this row read "no option" for
  Leyyo before, written before `keepServerErrors` was in the package). The default is a second
  charge on both (nvl-t566). NestJS's chapter gives three ways around it, the Leyyo README the
  option and an outbox.
- **Different, not better or worse**: a validation error belongs to the key in NestJS and not in
  Leyyo (nvl-t568); a key belongs to the caller in NestJS and to the caller and the route in Leyyo
  (nvl-t571).
- Where Leyyo is ahead: the keys of two users are apart with no code, where a forgotten `scope`
  hands one user the answer of another (nvl-t576); an empty key is refused instead of running
  unprotected, and `X-Idempotency-Key` is read (nvl-t570); the settings come from the environment
  with no code (nvl-t572); a replay names itself in `Cache-Status` and echoes the key (nvl-t562).
  Memory is refused in every environment but `development` and `test`, also in staging and when
  no environment is set, where NestJS refuses only `NODE_ENV=production` and runs on memory
  otherwise; and the exception takes a reason, from the environment with no code, which the log
  repeats at the start (nvl-t575).
  Leyyo also ships its durable stores, where the NestJS chapter has the application write its own
  (106 lines for the Drizzle store, 89 for the Redis one, counted in the chapter); none of them
  was run here.

## Findings against Leyyo

1. **`@Idempotent` has no option to keep a 5xx** (nvl-t566): after a 500 that came after the side
   effect the retry charges again. Since 0.1.12 the README says so and points to an outbox.
2. The package is `0.1.23` and marked experimental, while `@nestjs/idempotency` is stable since
   1.0.1 (2026-12-25; it was `0.0.4` when the rows were first measured). Here NestJS is ahead.

Fixed in `@leyyo/core` 2.0.211, measured before on 2.0.196 with `@leyyo/caller-idempotency`
0.1.17: the start refused for both memory stores printed neither code nor fix. Its log line had
the `MultipleError` as its only cause; the two refusals stood in the `stack` text, as `Suppressed:`
lines with their messages, and no `code`, `fix`, `IdempotencyRecords`, `LockRecords`,
`CALLER_IDEMPOTENCY_MEMORY_REASON` or `LOCK_MEMORY_REASON`. The log now lists them after the
`MultipleError` as causes of their own, each with its code and its fix; since `@leyyo/lock` 2.0.5
and `@leyyo/caller-idempotency` 0.1.18 each fix leads with the one line for a single pod
(nvl-t575).

Fixed in `@leyyo/caller-idempotency` 0.1.17, measured before on 0.1.16: a refused start named
one memory store of the two, the locks, and not the one the application asked for with
`@Idempotent()`; with `LOCK_MEMORY_REASON` set the next start was refused for the keys: two
failed starts to learn two stores. The verify hook now checks the store of the keys and then the
lock store before either stops the start, and throws one `MultipleError` when both are refused
(nvl-t575). The order of the two warnings of a
start that passes turned with it: the keys, then the locks (nvl-t574).

Fixed in `@leyyo/caller-idempotency` 0.1.16, measured before on 0.1.15: a lock store that was
missing was found at the first call with a key, not at the start (nvl-t575). The verify hook made
and checked the store of the keys only; outside `development` and `test` an application that
stated `CALLER_IDEMPOTENCY_MEMORY_REASON` and not `LOCK_MEMORY_REASON` started, and every call
with a key answered 500 (`leyyo.lock.memory-refused` in the log at each call). The hook now
resolves the lock store `main` too (`locks.get()`), the start exits with 1 on
`leyyo.lock.memory-refused` before the server listens, and the README of the package says so. In
development the warning `leyyo.lock.memory` moved with it, from the first call with a key to the
start (nvl-t574).

Fixed in `@leyyo/caller-idempotency` 0.1.15 with `@leyyo/lock` 2.0.4, measured before on 0.1.14
and 2.0.1: the memory store in production was a `warn` line and a running application, where
NestJS refused to start; it is refused now (nvl-t575). The only memory stores were in two test
kits (`@leyyo/caller-testing`, which has `vitest` as a required peer dependency, and
`@leyyo/lock-testing`); they are in `@leyyo/caller-idempotency` and `@leyyo/lock` now, made when
nothing is attached. The CHANGELOG of 0.1.15 names none of this (its line is about the caller's
baggage).

Fixed in `@leyyo/caller-idempotency` 0.1.12, measured before on 0.1.11: a missing store was found
at the first request with a key, as a 500, and not at the start (nvl-t574); nothing warned about
the memory store in production (nvl-t575; a stop since 0.1.15); the README did not say that a validation error is not
kept (nvl-t568; the behaviour is the same, the README now states it).

Fixed in `@leyyo/core` 2.0.166 with `@leyyo/server` 2.0.76, measured before on 2.0.162 and 2.0.69:
the check of the store ran after the server was opened, and the log of the failed start had
`http server listening` one line (1 ms) before `application start failed`. The server now
listens in the last stage of the start, after the verify hooks: the failed start has no such
line (nvl-t575 since 0.1.15, for the refused memory stores), and a start that passes writes it
before `application started` (nvl-t574).

## Two pods on one store (nvl-t1133)

Two processes of each side on one PostgreSQL (`ly-postgres`), started from `shared.main`:

| Row    | The store                                                                                                                                                                                                                       | Lines                                     |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Leyyo  | `IdempotencyRecords` of `@leyyo/caller-idempotency-records` and `LockRecords` of `@leyyo/lock-records` on a `PostgresRecordStore`; the table is made at the start in development and test, by `leyyo run core.schema` elsewhere | 8 more than `main.ts`: 4 imports, 4 calls |
| NestJS | a store the application writes (`nest/src/shared/postgres-idempotency.store.ts`), registered with `IdempotencyStorage`: the package ships only its in-memory store                                                              | 114: the store 102, the module 12         |

| What                                    | Leyyo                                                                   | NestJS   |
| --------------------------------------- | ----------------------------------------------------------------------- | -------- |
| the key of the first pod, at the second | 201 with the first answer, `Idempotent-Replayed: true`, no charge there | the same |
| the same key at both pods at once       | one 201 and one 409, one charge                                         | the same |
| a pod restarted                         | still knows the key: the replay, no charge                              | the same |

The NestJS store passes the contract suite of `@nestjs/idempotency/testing`, 19 cases with the
concurrent ones, after two changes it asked for: the key under its SHA-256 (a key of a few
thousand characters is too long for a b-tree entry) and the answer as `text` (a `\u0000` in a
payload is no `jsonb`). The table is made at the start here; a service would make it in a
migration.

- **Equal: what the two pods do.** Both replay, both let one of two concurrent calls run, both
  keep the key over a restart.
- **Leyyo is ahead on what it takes**: four calls on packages, against a store of 102 lines that
  the team writes, gets right (an atomic take-over of an expired key, a compare-and-set on the
  owner, the database's clock) and tests with the contract suite.

## Not measured

- **A pod that dies while it holds a key** on the shared store (the lease of 30 s on Leyyo,
  `lockTtl` of 60 s on NestJS), and the shared store under load: the two pods of nvl-t1133 are
  the only scenario on it.
- The default lifetime of 24 hours was read, not waited for; the lease and its renewal, a handler
  longer than the lease, `maxLockHold`.
- GraphQL mutations and microservice handlers (NestJS), queue jobs and broker messages (Leyyo),
  the key in a field of the input.
- Kept headers (`Location`, `ETag`), streamed answers, encryption of kept answers (`@Pii` with
  `@leyyo/protect`; `encryption` of the module), the events and diagnostics channels of
  `@nestjs/idempotency`, `storeIf`, `fingerprint`, `keyFrom`, tenants (`idempotency.useTenant`).
- A durable store of the keys with no lock store attached (the lock half of nvl-t575 runs on
  the memory stores only), and the reasons given in code
  (`attachMemory('main', { memory: { reason } })`).
- `@leyyo/payment`: its key goes out to a payment provider, and no provider was called.
- The community packages beyond the install of `@node-idempotency/nestjs`.
- The root `npm run check` and the whole `npx knip` were not run (other topics were being written
  in the same checkout); the topic's own suite, ESLint, Prettier, `x:type` and knip for its three
  workspaces were.
