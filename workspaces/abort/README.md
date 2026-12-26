# The client leaves mid-request

A quote of the Velo web shop takes 1.2 seconds: the handler asks a second service, the warehouse,
or counts the stock in 12 steps of 100 ms (the steps stand in for queries). The client closes its
connection after 100 ms, or the call has a time limit of 300 ms. Is the work stopped, and what
does the developer write for it (nvl-59)? Each side is one application, built with its own
compiler settings and started from `dist/` as a real process. The warehouse is a third process
(`suite/test/warehouse.main.ts`, plain `node:http`): it stops its work when its caller cancels
the request and records whether that happened and whether the work was finished.

```sh
npm test -w @leyyo/nest-vs-leyyo-abort
```

It needs no container.

Tested (2026-12-11): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/core`, `@nestjs/common`,
`@nestjs/platform-express` (Express 5.3.0) and `@nestjs/platform-fastify` (Fastify 5.12.8) 12.6.3,
`@nestjs/axios` 12.0.2 on axios 1.22.0, rxjs 7.8.2; `@leyyo/core` 2.0.194, `@leyyo/server` 2.0.96
on `@leyyo/server-node` 2.0.27, `@leyyo/http` 2.0.52 on `@leyyo/http-fetch` 2.0.27,
`@leyyo/common-http` 2.0.70, `@leyyo/security` 2.0.34.

## What each side writes

| Row                                  | Where the signal comes from                                                                                                                                                                                                           | How it is passed on                                                                                                                                                                                                                                                                            |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo                                | `ctx.signal` of the handler's second parameter (`ctx: HandlerContext`), as "Stopping a call" of the `@leyyo/core` README tells: aborted when the client is gone, when `@Timeout` answered, when the caller's `Request-Timeout` passed | nothing for an outgoing call: since `@leyyo/http` 2.0.51 (with `@leyyo/core` 2.0.184) `http.get(path)` of `@leyyo/http` takes the signal of the call it is made in; `http.get(path, { signal: ctx.signal })` does the same by hand; a loop gets the signal and calls `signal.throwIfAborted()` |
| Nest, async handler                  | none in NestJS for a plain route (NestJS 12 has `@SseSignal()` for `@Sse()` handlers only). By hand: a parameter decorator that makes an `AbortController` and aborts it on a `close` event                                           | `httpService.get(url, { signal })` of `@nestjs/axios` with `firstValueFrom`; the same loop                                                                                                                                                                                                     |
| Nest, the handler returns observable | nothing to write: NestJS 12 unsubscribes from an observable the handler returned when the client is gone, and `HttpService` cancels its request when it is unsubscribed                                                               | the handler returns `httpService.get(...).pipe(map(...))` instead of awaiting it                                                                                                                                                                                                               |
| Nest, the time limit                 | the `TimeoutInterceptor` of the documentation (Interceptors): `timeout()` of rxjs on the handler's observable, 408 on a `TimeoutError`                                                                                                | it has no signal; by hand `AbortSignal.any([signal, AbortSignal.timeout(300)])` in the handler                                                                                                                                                                                                 |

The NestJS documentation has no page for a client that leaves a plain route; `req.on('close')` is
what answers and articles write, so the hand-written decorator comes in two forms: on the
request's `close` (`@ClientSignal()`) and on the response's `close` with `writableFinished`
(`@GoneSignal()`). They differ for a request with a body, see below.

## The client leaves after 100 ms

| The handler                                          | Leyyo                                                                                                                                                   | Nest (Express and Fastify)                                                                                     |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| awaits the outgoing call, signal passed on           | canceled at the warehouse, its work stops (nvl-t542)                                                                                                    | canceled at the warehouse, its work stops (nvl-t550, nvl-t561)                                                 |
| awaits the outgoing call, no signal written          | canceled at the warehouse with nothing written, since `@leyyo/http` 2.0.51 (up to 2.0.50 the warehouse did all 12 steps for nobody) (nvl-t543)          | the warehouse does all 12 steps for nobody (nvl-t551, nvl-t561)                                                |
| awaits an outgoing call that must outlive the client | one line more: the call gets a signal of its own that never aborts, `{ signal }` of `new AbortController()`; the warehouse does all 12 steps (nvl-t543) | nothing to write: the awaited call without a signal (nvl-t551)                                                 |
| returns the client's observable, no signal           | no such form: a handler awaits, and its awaited call is canceled the same way (nvl-t543)                                                                | canceled at the warehouse with nothing written (nvl-t552, nvl-t561)                                            |
| step work, signal checked before each step           | stops within 3 steps (nvl-t544)                                                                                                                         | stops within 3 steps (nvl-t553)                                                                                |
| step work, signal forgotten                          | all 12 steps (nvl-t545)                                                                                                                                 | all 12 steps (nvl-t554)                                                                                        |
| `POST` with a JSON body, signal checked              | the client that stays gets 201 after 12 steps, the one that leaves stops the work (nvl-t546)                                                            | with `@GoneSignal()` the same (nvl-t556); with `@ClientSignal()` the client that **stays** gets 500 (nvl-t555) |
| the process afterwards                               | runs and answers (nvl-t549)                                                                                                                             | runs and answers (nvl-t560, nvl-t561)                                                                          |

The request's `close`, the form most often written by hand, is not "the client left": Node.js
emits it when the request's body was read. On a route with a JSON body the signal aborts before
the handler's first step, on both adapters, and a client that is still waiting gets

```json
{ "statusCode": 500, "message": "Internal server error" }
```

with no step done (nvl-t555, nvl-t561). On a `GET` the same decorator works (nvl-t550, nvl-t553),
so the mistake shows only on the first route with a body. Leyyo's server watches the response
(`ClientGoneError` when the connection closes before the answer was written whole), so its
`ctx.signal` is the same for both (nvl-t546).

**The row that scores is `@GoneSignal()`**, the form on the response's `close` (nvl-t556): the
client that stays gets 201 after its 12 steps and the one that leaves stops the work, **the same
as Leyyo** (nvl-t546). The `@ClientSignal()` row (`nest/src/quotes/client-signal.decorator.ts:13`,
the request's `close`) is the first-written form, kept as the trap it shows and not as the result
of NestJS: it is a hand-written decorator, NestJS 12.7.6 has none for a plain route (its
`@SseSignal()` is for `@Sse()` handlers, and `@Signal()` of `@nestjs/resilience` 1.0.0 aborts on
its time limit only, `dist/decorators/signal.decorator.d.ts:1-12`), and the correct form is in
the same application. What is left of the row is the code: 0 lines on Leyyo, 15 lines of a
decorator the team must write correctly on NestJS (see "Code").

## A time limit of 300 ms on the handler

| The handler                                              | Leyyo: `@Timeout(300)`                                                                                                                                  | Nest: `@UseInterceptors(new TimeoutInterceptor(300))`                                         |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| the answer                                               | 504 `leyyo.core.GatewayTimeoutError`, "Gateway timeout", since `@leyyo/core` 2.0.165 (up to 2.0.164 the name was `leyyo.core.InternalError`) (nvl-t547) | 408 `{"message":"Request Timeout","statusCode":408}` (nvl-t557)                               |
| awaits the outgoing call, signal passed on               | canceled at the warehouse (nvl-t547)                                                                                                                    | goes on: the signal follows the client, not the interceptor; all 12 steps (nvl-t557)          |
| awaits the outgoing call, no signal written              | canceled at the warehouse, since `@leyyo/http` 2.0.51 (up to 2.0.50 it went on, all 12 steps) (nvl-t547)                                                | goes on (the same handler as above)                                                           |
| awaits a call with a signal of its own that never aborts | goes on after the 504, all 12 steps at the warehouse (nvl-t547)                                                                                         | the awaited call without a signal: goes on after the 408 (nvl-t557)                           |
| returns the client's observable                          | no such form; the awaited call is canceled (nvl-t547)                                                                                                   | canceled at the warehouse with nothing written (nvl-t558)                                     |
| step work, signal checked                                | stops (nvl-t547)                                                                                                                                        | all 12 steps (nvl-t557)                                                                       |
| the time limit joined to the signal by hand              | not needed: `ctx.signal` is the one signal                                                                                                              | `AbortSignal.any([signal, AbortSignal.timeout(300)])`: the call and the steps stop (nvl-t558) |

## The caller's deadline: `Request-Timeout: 0.3`

| The handler                                              | Leyyo                                                                                                                                                                                                                                                                                                                                                                                                                                 | Nest                                                                             |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| awaits the outgoing call, no signal written              | canceled at the warehouse at 300 ms, and the warehouse got `Request-Timeout` of at most `0.3` itself; always 504 `leyyo.core.GatewayTimeoutError` since `@leyyo/http` 2.0.52, whether the call's own time left or the signal of the call, aborted by the deadline, ends it first (2.0.51 answered **500** `leyyo.core.InternalError` when the signal came first, 28 of 30 calls sent by hand; up to 2.0.50 always the 504) (nvl-t548) | the header is not read: 200 after the whole work, no deadline sent on (nvl-t559) |
| awaits a call with a signal of its own that never aborts | canceled at the warehouse at 300 ms by the time left, the same header sent on; always 504 `leyyo.core.GatewayTimeoutError` (nvl-t548)                                                                                                                                                                                                                                                                                                 | 200 after the whole work (nvl-t559)                                              |
| step work, signal checked                                | stops, 504 (nvl-t548)                                                                                                                                                                                                                                                                                                                                                                                                                 | 200 after all 12 steps (nvl-t559)                                                |
| step work, signal forgotten                              | 200 after all 12 steps, long after the deadline: the deadline aborts the signal and cuts outgoing calls, it does not answer by itself (nvl-t548)                                                                                                                                                                                                                                                                                      | 200 after all 12 steps                                                           |

NestJS has no deadline of a call; it would take a middleware that reads the header into an
`AbortSignal.timeout`, the hand-written signal joined with it, and an axios interceptor that
writes the time left into each outgoing request.

## What is logged

| Case                                            | Leyyo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Nest                                                                                                                                       |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| the client left, the step work stopped          | nothing; with `LOG_LEVEL=debug` one `debug` line, `handler refused the call`, `leyyo.http.ClientGoneError`, status 400 (nvl-t549)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `ERROR [ExceptionsHandler] DOMException [AbortError]: This operation was aborted` with its stack (nvl-t560)                                |
| the client left, the outgoing call was canceled | nothing, since `@leyyo/core` 2.0.162 (up to 2.0.160 one `error` line, `handler failed`); with `LOG_LEVEL=debug` one `debug` line, `handler refused the call`, status 400 and `error.type` `leyyo.http.ClientGoneError` as above; since `@leyyo/core` 2.0.164 its error is the canceled call, `leyyo.http.HttpClientCanceledError`: `GET .../stock/{run} was canceled` with its stack and the `ClientGoneError` as its cause, and the line says `recordedAs: leyyo.http.ClientGoneError` (the full name since `@leyyo/core` 2.0.165; 2.0.164: the bare `ClientGoneError`; 2.0.163: the `ClientGoneError` alone, the call named in no line; 2.0.162: status 500) (nvl-t549) | `ERROR [ExceptionsHandler] <ref *1> CanceledError: canceled` followed by the whole axios error: about 550 lines for one request (nvl-t560) |
| the client left, the returned observable ended  | no such form                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | nothing (nvl-t552)                                                                                                                         |
| the time limit passed                           | `error`, `handler failed`, `leyyo.core.HandlerTimeoutError`: `The call took longer than 300 ms` (nvl-t547)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | nothing: a 408 is an `HttpException` (nvl-t557)                                                                                            |
| the caller's deadline passed                    | `error`, `handler failed`. For an outgoing call cut by its time left, status 504, `leyyo.http.HttpClientTimeoutError`: `... did not answer within 300 ms` (the time it still had when it was made: 299 in some runs); for one ended by the signal of the call the same line since `@leyyo/http` 2.0.52, with the canceled call (`leyyo.http.HttpClientCanceledError`: `... was canceled`) and `leyyo.core.CallDeadlineError` as its causes (2.0.51: status 500, the canceled call as the error itself); for the step work, status 504, `leyyo.core.CallDeadlineError`: `The deadline of the call passed 300 ms after it was set` (nvl-t548)                               | no such feature                                                                                                                            |

A client that closed its tab while a call was out is no failure of the service. Since
`@leyyo/core` 2.0.162 Leyyo writes no line for it at the default level, whether step work stopped
or an outgoing call was canceled (nvl-t549); a time limit that passed is still `handler failed`
at `error` (nvl-t547). NestJS writes an `ERROR` record for both awaited forms (nvl-t560);
silencing it takes an exception filter for `CanceledError` and `AbortError`, which is not built
here.

## Code

Lines without blanks and comments.

| What                                         | Leyyo                                                                                                   | Nest                                                                                                                                   |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| a signal that aborts when the client is gone | 0 files, 0 lines                                                                                        | 1 file, 15 lines (`gone-signal.decorator.ts`; the form on the request, `client-signal.decorator.ts`, is 13)                            |
| the signal in a handler                      | the second parameter, `ctx: HandlerContext`, and its type import                                        | one parameter, `@GoneSignal() signal: AbortSignal`, and the import of the decorator                                                    |
| passed on to the outgoing call               | 0 lines since `@leyyo/http` 2.0.51 (`{ signal: ctx.signal }` in the call still works and does the same) | `{ signal }` in the call, and a `signal` parameter on the client class in between; nothing for a returned observable                   |
| an outgoing call that outlives its caller    | 1 line and 1 option: `const { signal } = new AbortController()`, `{ signal }` in the call               | 0 lines: the awaited call without a signal                                                                                             |
| passed on to step work                       | a `signal` parameter and `signal?.throwIfAborted()` in the loop                                         | the same two                                                                                                                           |
| a time limit that also stops the work        | 1 line, `@Timeout(300)`                                                                                 | 1 file of 23 lines (`timeout.interceptor.ts`), `@UseInterceptors(...)`, and one `AbortSignal.any([...])` line in each awaiting handler |
| the caller's deadline, read and sent on      | 0 lines                                                                                                 | not built                                                                                                                              |
| the application (all files of `src/`)        | 15 files, 253 lines                                                                                     | 12 files, 252 lines (with both decorators and the Fastify entry point)                                                                 |

## What silently keeps running when the developer forgets

Neither framework stops a promise. Step work that did not get the signal runs to its end for a
client that is gone, in both, with no warning and no log line (nvl-t545, nvl-t554). The outgoing
call differs since `@leyyo/http` 2.0.51: Leyyo's client takes the signal of the call when it is
given none, so the forgotten form is canceled when the client leaves (nvl-t543) and when
`@Timeout` answers (nvl-t547); NestJS's awaited call runs to its end (nvl-t551), also after the
408 of the `TimeoutInterceptor` (nvl-t557). Up to `@leyyo/http` 2.0.50 the two were the same
here.

| Forgotten                                         | Leyyo                                                                        | Nest                                                        |
| ------------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------- |
| the signal on an awaited outgoing call            | nothing to forget: canceled                                                  | runs on                                                     |
| the signal on a returned observable               | no such form                                                                 | nothing to forget: canceled                                 |
| the signal in step work                           | runs on                                                                      | runs on                                                     |
| the time limit joined to the signal               | nothing to forget: `ctx.signal` carries it                                   | the work runs on after the 408                              |
| the signal of its own on a call that must outlive | the call is canceled with its caller: a notification that is never delivered | nothing to forget for an awaited call: it runs on           |
| which `close` event the hand-written signal hears | nothing to write                                                             | every route with a body answers 500 (the request's `close`) |

The default turned around on the Leyyo side: before, forgetting cost work for nobody; now it
costs a call that should have gone on (an audit record, a notification after the answer) when
its developer did not give it a signal of its own. The `@leyyo/http` README says so ("pass one
that never aborts for work that must outlive the call"); the suite runs that form (nvl-t543,
nvl-t547).

The default stays (decided 2026-12-26, nvl-1040, by the session that works the nvl items): a call
canceled with its caller frees the connection, the downstream's work and the pool at once, on
every route, with nothing written; the call that must go on is the rarer one, and it is the one
that says so, in one line. Turned the other way, every route would have to remember the signal to
stop the work for nobody, as on the NestJS side (the first row of the table above).

## The community row: nestjs-abort-controller

`nestjs-abort-controller` 1.3.1 gives a per-request signal (`AbortControllerModule.forRoot()`,
`@NestAbortSignal() signal: AbortSignal`, a `timeout` option in the same signal, an optional
`AbortExceptionFilter`). It could not be installed next to NestJS 12: its peer range is
`@nestjs/common` and `@nestjs/core` `^11.0.0`, and `npm install` stops with

```text
npm error ERESOLVE unable to resolve dependency tree
npm error Could not resolve dependency:
npm error peer @nestjs/common@"^11.0.0" from nestjs-abort-controller@1.3.1
```

so it is not measured. Read from its published code (not run): a middleware that aborts on the
response's `close` unless `finish` came first, the form of `@GoneSignal()` here, and one timer
per request (30 seconds by default) that aborts the same signal.

## Where NestJS is ahead or equal

- **No longer ahead, equal: an outgoing call is canceled with nothing written.** NestJS cancels
  the call the handler returned as an observable, when the client leaves (nvl-t552) and when the
  `TimeoutInterceptor` fires (nvl-t558), on Express and Fastify (nvl-t561). Up to `@leyyo/http`
  2.0.50 Leyyo's client was canceled only when the handler passed `ctx.signal` on; since 2.0.51
  the awaited call that got no signal is canceled in both cases too (nvl-t543, nvl-t547).
- **No longer equal, behind: the awaited outgoing call without a signal.** NestJS's runs to its end for a client
  that left (nvl-t551) and after the 408 (nvl-t557); Leyyo's is canceled (nvl-t543, nvl-t547). It
  was equal up to `@leyyo/http` 2.0.50.
- **Ahead: a call that must outlive its caller takes nothing in NestJS**, the awaited call
  without a signal (nvl-t551); in Leyyo it takes a signal of its own (nvl-t543, nvl-t547).
- **No longer ahead, equal: the status of a time limit is the same on every run**, 408 in
  NestJS (nvl-t557), 504 in Leyyo for `@Timeout` (nvl-t547) and, since `@leyyo/http` 2.0.52,
  for a caller's `Request-Timeout` (nvl-t548), which NestJS does not read at all (nvl-t559).
  With `@leyyo/http` 2.0.51 NestJS was ahead here: Leyyo answered 500 or 504 for the same call
  from run to run.
- **Equal: passed on by hand, both stop the same work**: the outgoing call (nvl-t542, nvl-t550)
  and the steps (nvl-t544, nvl-t553), and step work runs on the same way when the signal is
  forgotten (nvl-t545, nvl-t554).
- **Equal: the process stays up** after every case on both sides (nvl-t549, nvl-t560).
- **No longer equal: the log of a client that left.** Up to `@leyyo/core` 2.0.160 both sides
  logged a canceled outgoing call as an error. Since 2.0.162 Leyyo writes nothing for it
  (nvl-t549), and NestJS still writes its `ERROR` record for the awaited forms (nvl-t560). NestJS
  logs nothing for a canceled returned observable (nvl-t552) and for a 408 (nvl-t557).
- **Equal on the adapters**: the Fastify adapter gave the same result as Express in every row
  measured on it (nvl-t561), so it has no row of its own.

## Findings on the Leyyo side

1. Fixed in `@leyyo/core` 2.0.162: **a client that left was logged as a failed handler at
   `error`** when its outgoing call was canceled through `ctx.signal` (2.0.160: `"level":"error"`,
   `"message":"handler failed"`, `leyyo.http.HttpClientCanceledError`). Now it writes nothing at
   the default level and one `debug` line, `handler refused the call`, with `LOG_LEVEL=debug`
   (nvl-t549). In 2.0.162 the two cases of the same event differed in that debug line (stopped
   step work `leyyo.http.ClientGoneError` with `"status":400`, a canceled call
   `leyyo.http.HttpClientCanceledError` with `"status":500`); since `@leyyo/core` 2.0.163 both
   have `"status":400` and `leyyo.http.ClientGoneError` as `error.type`. In 2.0.163 the line of
   a canceled call no longer said which call was canceled; fixed in `@leyyo/core` 2.0.164: its
   error is the canceled call again (`GET .../stock/{run} was canceled`, the whole stack with
   the handler's frame, the `ClientGoneError` as its cause), and the field
   `recordedAs` says what the call was recorded as. In 2.0.164 that field was the bare class
   name (`"recordedAs":"ClientGoneError"`), where `error.type` of the same line was the full
   name; fixed in `@leyyo/core` 2.0.165: it is `"recordedAs":"leyyo.http.ClientGoneError"`, the
   same name as `error.type`.
2. Fixed in `@leyyo/http` 2.0.51 with `@leyyo/core` 2.0.184: **`@Timeout` and a client that
   left did not cancel an outgoing call that got no signal**, while a caller's `Request-Timeout`
   did. Now the client takes the signal of the call (`callSignal` of `@leyyo/core`) when a
   request is given none (nvl-t543, nvl-t547); a request's own signal replaces it, which is the
   way out for work that must outlive the call.
3. **A passed `Request-Timeout` does not end the call**: a handler that ignores the signal
   answers 200 after its whole work of 12 steps (nvl-t548). As documented (the deadline
   aborts `ctx.signal`), but a caller that sent `Request-Timeout: 0.3` may expect a 504 at 0.3.
4. Fixed in `@leyyo/core` 2.0.165: **the 504 of `@Timeout` and of the deadline carried the name
   of a 500.** With no `DEPLOY_ENV` set it was answered as
   `{"name":"leyyo.core.InternalError","message":"Internal error","params":{},"status":504,...}`.
   Now it is
   `{"name":"leyyo.core.GatewayTimeoutError","message":"Gateway timeout","params":{},"status":504,...}`,
   so a client can decide about a retry by the name (nvl-t547, nvl-t548). The message is still
   masked: which limit passed is only in the log.

5. Fixed in `@leyyo/http` 2.0.52: **a passed `Request-Timeout` was answered 500 instead of
   504, most of the time, when the handler awaited an outgoing call** (nvl-t548). The deadline
   aborts the signal of the call and the call's own time left ends at the same 300 ms; since
   2.0.51 the call listens to both. In 2.0.51 a call ended by the signal failed as
   `leyyo.http.HttpClientCanceledError` (a 500, masked as `leyyo.core.InternalError`, with
   `leyyo.core.CallDeadlineError`, a 504, only as its cause): sent by hand one after another,
   28 of 30 calls were the 500 and 2 the 504. Now a call whose signal was aborted by the
   deadline is a time limit like the one its time left ends: `leyyo.http.HttpClientTimeoutError`,
   the 504 `leyyo.core.GatewayTimeoutError`, 9 of 9 runs of the test by hand (the signal first
   in 6 of them, the time left in 3). Which came first shows only in the log line: with the
   signal first the error has the canceled call and the `CallDeadlineError` as its causes, with
   the time left first it has none.

## Not measured

- **Step work that reads the signal of the call itself** (`callSignal.signal` of `@leyyo/core`
  instead of a `signal` parameter): not built here; the step work of both sides gets the signal
  as a parameter or not at all.

- **A database query canceled by the signal.** It needs a server in a container (PostgreSQL:
  `pg_stat_activity` shows whether the query still runs). It would take, per side, a route that
  runs `SELECT pg_sleep(2)` and a second connection that reads `pg_stat_activity` after the
  client left: Leyyo with the signal option of `@leyyo/sql`, NestJS with TypeORM or Prisma, where
  a query takes no `AbortSignal` and the hand-written way is `pg_cancel_backend`. The step work
  here stands in for it only as "work between awaits".
- **nestjs-abort-controller** run against NestJS 12 (see above): it would take an `overrides`
  entry or `--legacy-peer-deps` in the root.
- **`@SseSignal()`** of NestJS 12 (server-sent events) and Leyyo's stream handlers: streams are
  another topic; here every route answers once.
- **HTTP/2, a proxy in between and keep-alive pipelining**: the client here closes a plain
  HTTP/1.1 connection of its own. A proxy that keeps its upstream connection open after the
  browser left hides the event from both frameworks.
- **The other providers**: `@leyyo/http-axios`, `-undici`, `-got`, `-ky`, `-superagent` on the
  Leyyo side, `fetch` or undici by hand on the NestJS side; only `@leyyo/http-fetch` and
  `@nestjs/axios` ran.
- Timings: the machine was busy; the tests assert what stopped and what ran on, not how fast.
