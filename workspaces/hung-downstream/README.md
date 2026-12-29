# A downstream service that hangs

A quote of the Velo web shop asks a second service, the warehouse. The warehouse accepts every
request and does not answer: it holds it for 30 seconds. What do the callers of the shop get,
what piles up in the shop and at the warehouse, and what does the developer write against it: a
time limit, retries with jitter, a circuit breaker (nvl-58)? Each side is one application, built
with its own compiler settings and started from `dist/` as a real process. The warehouse is a
third process (`suite/test/warehouse.main.ts`, plain `node:http`): it counts the requests that
reached it, how many it holds, how many its caller canceled, and when each one came.

The topic has two parts. The suite asserts what does not depend on the clock: statuses, the
number of requests at the warehouse, what is canceled, what is logged. Its warehouse hangs for 3
seconds and the time limit is 400 ms. The measurement command runs the same applications against
a hang of 30 seconds under a steady load and writes the times, the pile and the memory.

```sh
npm test -w @leyyo/vs-nest-hung-downstream               # about 30 seconds
node workspaces/hung-downstream/commands/measure.cjs           # about 30 minutes, alone on the machine
```

It needs no container.

Tested (2026-12-29, the measurement): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/core`,
`@nestjs/common` and `@nestjs/platform-express` 12.7.6 (Express 5.3.0), `@nestjs/axios` 12.0.3 on
axios 1.22.0, rxjs 7.8.2; the community row axios-retry 4.5.0 and opossum 10.0.0; `@leyyo/core`
2.0.323, `@leyyo/server` 2.0.172 on `@leyyo/server-node` 2.0.49, `@leyyo/http` 2.0.76 on
`@leyyo/http-fetch` 2.0.32 (its default) and on `@leyyo/http-axios` 2.0.35, `@leyyo/util-retry`
2.0.15, `@leyyo/util-circuit` 2.0.17, `@leyyo/common-http` 2.0.103, `@leyyo/security` 2.0.64.
`@leyyo/http-node` is not measured. The suite was recorded on 2026-12-04 with `@leyyo/core` 2.0.167,
`@leyyo/server` 2.0.77, `@leyyo/http` 2.0.50 and NestJS 12.6.3.

The official row (2026-12-25, nvl-1065): `@nestjs/resilience` 1.0.0 on `@nestjs/core`,
`@nestjs/common` and `@nestjs/platform-express` 12.7.6, `@nestjs/axios` 12.0.3; the application is
`official/nest`, a workspace of its own, its tests `suite/test/official.test.ts` (nvl-t1089 to
nvl-t1093). It uses the package as its API documents it for code inside services: presets in
`ResilienceModule.forRoot`, run with `ResilienceService.preset(name).execute(({ signal }) => ...)`
around the call of `HttpService`, with the attempt's `signal` passed to axios; the reservation
has a second route with `@Retry()`, `@Timeout()` and `@Signal()` on the handler. The breaker has
the numbers of the Leyyo client. The NestJS rows of the measurement were not run again on it:
its times, pile and memory are to measure alone.

Neighbours, not measured again here: `workspaces/sdk` has what a timeout is in the `catch` of
the caller (`HttpClientTimeoutError`, `AxiosError` `ECONNABORTED`, nvl-t369) and left retries and
the circuit breaker open; `workspaces/abort` has the caller that leaves, `@Timeout` on the
handler and the caller's `Request-Timeout` (nvl-t542 to nvl-t561); `workspaces/trace` has the
504 named `leyyo.core.GatewayTimeoutError`.

## The rows

Every row is a route of the shop that asks the warehouse through a client with one more
protection than the row before it.

| Protection          | Leyyo: an option of `HttpClient` (`@leyyo/http`)                            | Nest as documented: `HttpService` (`@nestjs/axios`)                                                | Nest, community                                                          | Nest, official: `@nestjs/resilience` 1.0.0                                                                                                    |
| ------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| no time limit       | nothing written                                                             | nothing written                                                                                    |                                                                          | nothing written; a preset without `timeout` gets none                                                                                         |
| a time limit        | `timeoutMs`                                                                 | `{ timeout }` of axios, on the module or the request                                               |                                                                          | `timeout` of a preset in `ResilienceModule.forRoot`, the attempt's `signal` passed to axios                                                   |
| retries with jitter | `retry: { times: 2, delayMs }`                                              | none in NestJS; `retry({ count, delay })` of rxjs with the jitter and the choice of errors by hand | axios-retry: `axiosRetry(httpService.axiosRef, ...)`, `exponentialDelay` | `retry: { attempts: 3, backoff: { delay } }` of the preset (full jitter by default), or `@Retry()` on the handler                             |
| a circuit breaker   | `circuit: { failureRate, windowSize, minimumCalls, halfOpenCalls, openMs }` | none in NestJS and none in its documentation                                                       | opossum around the call, its open error mapped to a 503 by hand          | `circuitBreaker: { failureRateThreshold, slidingWindow, minimumCalls, halfOpenMaxCalls, openDuration }` of the preset, or `@CircuitBreaker()` |

The Leyyo client and its options:

```ts
readonly guarded = new HttpClient({
  name: 'warehouse',
  baseUrl: config.get(WarehouseConfig).baseUrl,
  audience: 'internal',
  timeoutMs: config.get(WarehouseConfig).timeoutMs,
  retry: { times: 2, delayMs: config.get(WarehouseConfig).retryDelayMs },
  circuit: { failureRate: 0.5, windowSize: 10, minimumCalls: 4, halfOpenCalls: 2, openMs: config.get(WarehouseConfig).openMs },
});
```

`@RemoteService` of `@leyyo/util-remote` holds the same options once for every client of a
service (`@Remote(WarehouseService)`, `new HttpClient({ service: WarehouseService })`); the topic
writes them on the client, so each row has a client of its own. The breaker of the community row
has the same numbers where opossum has the option (`errorThresholdPercentage: 50`,
`volumeThreshold: 4`, `resetTimeout`); what the numbers count differs, see below.

## What the suite asserts

### Time limit

| Case                           | Leyyo                                                                                                                                                                      | Nest                                                                                                                                                                                  | Nest, official: `@nestjs/resilience` 1.0.0                                                                                                           |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| no time limit written          | nothing is sent: 500 at once, the developer error `leyyo.http.client.missing-timeout` in the log, "Give a timeoutMs to the request, the client or the provider" (nvl-t903) | axios has no default timeout: 20 calls are 20 requests held at the warehouse, none canceled, each answered 200 after the whole hang; no log line (nvl-t912)                           | silent, as on `nest`: a preset without `timeout` waits as long as the warehouse, the request held, 200 after the whole hang, no log line (nvl-t1090) |
| a time limit, the answer       | 504 `{"name":"leyyo.core.GatewayTimeoutError","message":"Gateway timeout","params":{},"status":504,...}` (nvl-t904)                                                        | `{"statusCode":500,"message":"Internal server error"}`: an `AxiosError` is no `HttpException` (nvl-t913)                                                                              | 504 `{"statusCode":504,"error":"Gateway Timeout","message":"The operation timed out","code":"TIMEOUT"}`: the package maps its error (nvl-t1089)      |
| a time limit, at the warehouse | the request is canceled, nothing stays open (nvl-t904)                                                                                                                     | the request is canceled, nothing stays open (nvl-t913)                                                                                                                                | the request is canceled through the signal of the attempt, nothing stays open (nvl-t1089)                                                            |
| a time limit, the log          | one `error` line, `handler failed`, `leyyo.http.HttpClientTimeoutError`: `GET .../stock/bike did not answer within 400 ms`, with its stack (nvl-t904)                      | `ERROR [ExceptionsHandler] <ref *1> AxiosError: timeout of 400ms exceeded` followed by the whole axios error: more than 300 lines for one call (nvl-t913), about 540 in the runs here | nothing: the 504 is an `HttpException`, which the exception handler of NestJS does not log (nvl-t1089)                                               |

A missing time limit shows on the Leyyo side at the first call of the client, not when the
application starts: the process starts and every call of that client is a 500 (nvl-t903). A
timeout may come from the request, the client, the provider or `HTTP_CLIENT_TIMEOUT_MS`.

### Retries

| Case                                   | Leyyo                                                                                                                                                                 | Nest, rxjs by hand                                                                     | Nest, axios-retry                                                                                                                                                           | Nest, official: `@nestjs/resilience` 1.0.0                                                                                                                     |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a `GET` to the hung warehouse          | three requests, each canceled at its own time limit, then 504 (nvl-t905)                                                                                              | three requests, each canceled, then 500 (nvl-t914)                                     | as its README sets it up (`retries`, `exponentialDelay`): **one** request, a timeout is not tried again; told to (`retryCondition`, `shouldResetTimeout`), three (nvl-t916) | three requests, each canceled at its own time limit, then 504 (nvl-t1091)                                                                                      |
| a `POST` through the same retry        | sent once: the client's retry covers `GET`, `HEAD`, `PUT`, `DELETE`, `OPTIONS` (nvl-t906)                                                                             | sent three times: the operator does not know the method, nothing refuses it (nvl-t914) | sent once: its default condition tries only idempotent methods, and the condition written for timeouts here names them (nvl-t916)                                           | through the policy in the service: sent three times, the policy does not know the method (nvl-t1091); `@Retry()` on the `POST` handler: sent once (nvl-t1091)  |
| a retry asked for a `POST`             | refused before anything is sent: 500, developer error `leyyo.http.client.unsafe-retry`, "A retry of a POST may change something twice; name it in methods" (nvl-t906) | no such check                                                                          | no such check: a `retryCondition` that says yes to a timeout of a `POST` sends it again (not run)                                                                           | no such check for a policy; `@Retry()` on a `POST` handler is inactive, with one `WARN` at the start that names the handler and `idempotent: true` (nvl-t1091) |
| the waits between the tries            | differ from call to call; no try comes before the time limit of the one before it (nvl-t907); the range is in the measurement                                         | the jitter is the line the developer writes; the range is in the measurement           | `exponentialDelay`: its own jitter of up to 20 %; the range is in the measurement                                                                                           | full jitter by default (`backoff.jitter`); the range is to measure alone                                                                                       |
| the log of a call that was tried again | one line for the call, none per try (nvl-t905)                                                                                                                        | one `ERROR` record for the call, none per try                                          | one `ERROR` record for the call, none per try                                                                                                                               | nothing for the call, nothing per try (nvl-t1089, nvl-t1091)                                                                                                   |

Two defaults of axios-retry matter for a service that hangs, both read in its code and seen in
nvl-t916: its `retryCondition` leaves out `ECONNABORTED`, the code of an axios timeout, and
`shouldResetTimeout` is `false`, so the tries share one time limit.

### Circuit breaker

| Case                                                    | Leyyo                                                                                                                                                                                                                                                                                                                          | Nest, opossum around the axios-retry call                                                                                                                                                                               | Nest, official: `@nestjs/resilience` 1.0.0                                                                                                                                                       |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| what opens it                                           | the fourth failed **try** (`minimumCalls: 4`): one call of three tries and the first try of the next, four requests at the warehouse (nvl-t908)                                                                                                                                                                                | four failed **calls** (`volumeThreshold: 4`): each with its three tries inside the breaker, twelve requests at the warehouse (nvl-t918)                                                                                 | the fourth failed **try**, as on Leyyo: the retry wraps the breaker, so every try is recorded; one call of three tries and the first try of the next, four requests (nvl-t1092)                  |
| a call while it is open                                 | 503 `{"name":"leyyo.core.ServiceUnavailableError","message":"Service unavailable","params":{},"status":503,...}`, nothing sent; 40 calls at once the same (nvl-t908)                                                                                                                                                           | 503 `{"message":"The warehouse is not available","error":"Service Unavailable","statusCode":503}` with the mapping by hand; without it `{"statusCode":500,"message":"Internal server error"}`; nothing sent (nvl-t918)  | 503 `{"statusCode":503,"error":"Service Unavailable","message":"Service temporarily unavailable","code":"CIRCUIT_OPEN"}` with `Retry-After`, nothing sent; 40 calls at once the same (nvl-t1092) |
| the retry and the open circuit                          | an open circuit is not tried again: the call whose first try opened it is answered 504, the time-out it waited for, without a second request (nvl-t908; 503 before `@leyyo/http` 2.0.55)                                                                                                                                       | the retry is inside the breaker                                                                                                                                                                                         | an open breaker is not tried again; the call whose try opened it is answered 503, the error of its last try, where Leyyo answers 504 (nvl-t1092)                                                 |
| the log                                                 | one `warn` line when it opens, `circuit opened`, `{"circuit":"warehouse","openMs":3000}`; a `warn` line `handler refused the call`, `leyyo.util.circuit.CircuitOpenError`: `the circuit warehouse is open; try again in N ms`, without a stack, for every refused call (nvl-t908); one `info` line `circuit closed` (nvl-t909) | nothing when it opens or closes (opossum emits events; a listener would log them); `ERROR [ExceptionsHandler] Error: Breaker is open` for a refused call without the mapping, nothing with it (nvl-t918)                | nothing when it opens or closes, nothing for a refused call (nvl-t1092); `ResilienceEvents` gives the events to a listener                                                                       |
| after the open time, the warehouse still hanging        | two trial calls go out (`halfOpenCalls: 2`), 40 calls at once are two requests at the warehouse, and it opens again (nvl-t909)                                                                                                                                                                                                 | one trial call (opossum's half-open state has one); not run with the warehouse hanging                                                                                                                                  | two trial calls (`halfOpenMaxCalls: 2`), 40 calls at once are two requests at the warehouse, and it opens again (nvl-t1092)                                                                      |
| after the open time, the warehouse answering            | the trial calls close it: 200 (nvl-t909)                                                                                                                                                                                                                                                                                       | the trial call closes it: 200 (nvl-t918)                                                                                                                                                                                | the trial calls close it: 200 (nvl-t1092)                                                                                                                                                        |
| a breaker with its own time limit, the call without one | no such form: the time limit is the client's                                                                                                                                                                                                                                                                                   | opossum's `timeout` answers at the limit and does not cancel the call: the request stays open at the warehouse until it answers, for nobody (nvl-t917); canceling takes its `abortController` option passed on to axios | no such form: the time limit is a stage of the same policy and cancels the try (nvl-t1089)                                                                                                       |

### Requests piling up

40 calls at once, the warehouse hanging (the suite's burst; the steady load is in the measurement):

| Protection          | Leyyo                                                                                                            | Nest                                                                                                                                  | Nest, official: `@nestjs/resilience` 1.0.0                                               |
| ------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| no time limit       | none: refused (nvl-t903)                                                                                         | every call holds a request for the whole hang (nvl-t912, with 20 calls)                                                               | silent, no default (nvl-t1090, one call)                                                 |
| a time limit        | 40 requests, all canceled at the limit, none open afterwards (nvl-t910)                                          | the same, measured with one call (nvl-t913)                                                                                           | 40 requests, all canceled at the limit, none open afterwards (nvl-t1093)                 |
| retries             | 120 requests, all canceled (nvl-t910)                                                                            | rxjs by hand: 120 requests, and the next 40 calls another 120 (nvl-t915)                                                              | 120 requests, all canceled (nvl-t1093)                                                   |
| the circuit breaker | at most 40 requests: the first tries that were out before it opened, no retry; the next 40 calls none (nvl-t910) | opossum on a fresh process: 120 requests, every call's three tries were out before one call failed; the next 40 calls none (nvl-t918) | at most 40 requests on a fresh process; the next 40 calls none (nvl-t1093)               |
| afterwards          | no request held, the process answers, its memory under three times the start (nvl-t911)                          | the same (nvl-t915, nvl-t918)                                                                                                         | no request held, the process answers, its memory under three times the start (nvl-t1093) |

Neither breaker stops what is already on its way: a breaker counts outcomes, and with a service
that hangs the first outcome comes one time limit after the first call.

## What is checked for the developer, and what silently breaks when it is forgotten

| Forgotten                                 | Leyyo                                                                                                | Nest                                                                                                                                                                            | Nest, official: `@nestjs/resilience` 1.0.0                                                                                                                              |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the time limit                            | checked: every call of the client fails with a developer error that says where to give it (nvl-t903) | silent: every call waits as long as the warehouse does, and every waiting caller holds a request there (nvl-t912)                                                               | silent: the package gives no time limit of its own (`defaults.timeout` only fills `@Timeout()` without an argument), the try waits as long as the warehouse (nvl-t1090) |
| the status of a call that ran out of time | nothing to write: 504 with a name (nvl-t904)                                                         | a plain 500 until an exception filter or a `catchError` maps the `AxiosError` (nvl-t913)                                                                                        | nothing to write: 504 with a `code` (nvl-t1089)                                                                                                                         |
| which errors a retry may repeat           | nothing to write: unreachable, no answer in time, 502, 503, 504                                      | rxjs: `retry` repeats every error, a 404 too, until the developer filters (the filter is 4 of the 20 lines here); axios-retry: timeouts are left out until asked for (nvl-t916) | every error but a client error (`isClientError()`: 4xx but 408 and 429), so a 404 is not repeated (read in its code, not run); `retryIf` to change it                   |
| that a `POST` must not be repeated        | checked: the client's retry skips it, a request's own retry of it is refused (nvl-t906)              | rxjs: silent, three reservations (nvl-t914); axios-retry: skipped by its default condition (nvl-t916)                                                                           | a policy in a service: silent, three reservations (nvl-t1091); `@Retry()` on the handler: skipped, with a start warning (nvl-t1091)                                     |
| the jitter                                | nothing to write: full jitter by default (nvl-t907)                                                  | rxjs: silent, every caller that failed together tries again together; axios-retry: `exponentialDelay` has it, its default `retryDelay` is no delay                              | nothing to write: full jitter by default                                                                                                                                |
| a time limit per try                      | nothing to write: each try has its own                                                               | rxjs: each subscription is a new request with its own; axios-retry: one limit shared by the tries until `shouldResetTimeout`                                                    | nothing to write: the timeout is per attempt                                                                                                                            |
| the breaker's open error as a 503         | nothing to write (nvl-t908)                                                                          | a plain 500 with an `ERROR` record (nvl-t918)                                                                                                                                   | nothing to write: 503 with `Retry-After` (nvl-t1092)                                                                                                                    |
| canceling the call the breaker gave up on | no such form                                                                                         | silent: the request stays open at the warehouse (nvl-t917)                                                                                                                      | nothing to write: the try is canceled through its signal, when the call passes the signal on (nvl-t1089)                                                                |

## Code

Lines without blanks and comments.

| What                                               | Leyyo                                                                                    | Nest as documented                                                                                     | Nest, community                                                                                               | Nest, official: `@nestjs/resilience` 1.0.0                                              |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| a time limit                                       | 1 line, `timeoutMs` on the client                                                        | 1 option, `{ timeout }` on the request or the module                                                   | the same                                                                                                      | 1 line in the preset, and the `signal` passed on in each call                           |
| retries of what is safe to repeat, with jitter     | 1 line, `retry: { times: 2, delayMs }`                                                   | 20 lines (`retried()` of `warehouse.client.ts`, 18, and its two constants), and the call wrapped in it | 10 lines: `axiosRetry(...)`, `SAFE_METHODS`, `RETRY_DEFAULT`, `RETRY_TIMEOUTS`, and the option on the request | 1 line, `retry: { attempts: 3, backoff: { delay } }`                                    |
| a circuit breaker                                  | 7 lines, `circuit: { ... }` (1 with its defaults)                                        | not in NestJS                                                                                          | 9 lines for the breaker and its options, 10 for the method that maps its open error to a 503                  | 7 lines, `circuitBreaker: { ... }` of the preset                                        |
| the client of the warehouse (all rows)             | `warehouse.client.ts`, 42 lines                                                          | `warehouse.client.ts`, 57 lines (no breaker)                                                           | `community-warehouse.client.ts`, 80 lines                                                                     | `warehouse.client.ts`, 48 lines (with the breaker, and a row whose limit was forgotten) |
| the application (all files of `src/` of the entry) | 12 files, 153 lines on the work of the documented row (no breaker); 175 with the breaker | 9 files, 126 lines                                                                                     | 9 files, 159 lines                                                                                            | 9 files, 154 lines (of them 35 in `app.module.ts`, the presets)                         |

Each row is counted on the same work (recounted 2026-12-27, nvl-1058). The Leyyo count leaves out
what no NestJS row has: the routes `retry-unsafe` and `retry-wrapped` of
`reservations.controller.ts` with the import of `retryTool` (nvl-t1131), and the axios entry
(`axios.main.ts`, `axios-client-setup.service.ts`). Against the documented row, which has no
breaker, the breaker is left out too: the route `/quotes/breaker`, the client `guarded` and
`WAREHOUSE_OPEN_MS`. Up to 2026-12-27 the totals were 199 lines in 13 files and 186 in 12 with some
of these. The Leyyo application is still the longer one: its config class, DTOs and setup
services are files of their own.

## The measurement

`commands/measure.cjs` runs twelve rows: Leyyo and Nest without a time limit, with one, with
retries (Nest twice: rxjs by hand and axios-retry told to try a timeout again), and with the
circuit breaker (Leyyo, and Nest with axios-retry and opossum); and the three protected Leyyo rows
again on `@leyyo/http-axios`.

Method, for every run of a row:

- A fresh warehouse process and a fresh shop process, the shop from its build (`node
dist/main.js` or `dist/community.main.js`), `NODE_ENV=production`, the log at the level each
  framework has by default (Leyyo `info` as JSON lines, NestJS its console logger), both written
  to a pipe that the command reads and counts. One shop runs at a time.
- Warm-up: the warehouse answers; 30 calls to the row's route.
- Load: the warehouse holds every request for 30 seconds. Calls arrive at 20 a second for 40
  seconds (800 calls), as an open loop: a new call does not wait for the one before it, as the
  users of a shop do not. Each call is a `GET` on a connection of its own (`node:http`, no
  keep-alive).
- Drain: no new calls; the run waits until every caller has its answer.
- Recovery: the warehouse answers again; one call every 250 ms until the first 200.
- Read every 200 ms: the calls waiting for the shop (counted by the command), the requests held
  at the warehouse (its `/control/stats`), the resident memory of the shop's process (`ps -o
rss=`).
- The time limit is 2 seconds a try, the retry delay 200 ms (doubling), the circuit stays open
  for 10 seconds. Three runs a row, the rows in turn; a cell is the median of the runs with the
  lowest and the highest.
- The waits between the tries of one call are the gaps of its arrivals at the warehouse minus
  the time limit.

The real run takes about 30 minutes (36 runs of 50 to 90 seconds) and wants the machine to
itself: nothing else that loads the CPU, and no other topic's measurement beside it. `--quick`
(a hang of 2 seconds, 3 seconds of load, one run, about a minute) only proves that the command
works. Every run is written to `results/hung-downstream-<date>.json` with the Node.js version,
the platform, the CPU model, the package versions and the parameters. It writes no large file.

```sh
node workspaces/hung-downstream/commands/measure.cjs [--quick] [--runs 3] [--no-build] [--only leyyo-breaker,nest-none] [--rate 20] [--load-s 40]
```

Run on 2026-12-29 (31 minutes, the machine otherwise idle: load average 2.5 before and 1.9 after, on 16 cores): Node.js 24.22.1, darwin 24.2.0 arm64, Apple M3 Max (16 cores, 64 GB), the versions of "Tested" above. The warehouse holds a request 30 s; 20 calls a second for 40 s (800 calls a run); time limit 2000 ms a try; retry delay 200 ms; circuit open 10 s; 3 runs a row. A cell is the median of the runs, with the lowest and highest in brackets when they differ. Every run: `results/hung-downstream-2026-12-29.json`. "Leyyo" is the application on its default client, `@leyyo/http-fetch` (Node.js's `fetch`); "Leyyo on axios" is the same application on `@leyyo/http-axios`, the HTTP library `@nestjs/axios` uses. `@leyyo/http-node` is not measured. The earlier runs are compared under "The memory over the runs".

### What the callers of the shop get

| Protection                             | Row                           | Answers by status                            | Median wait (ms)       | 95th percentile (ms) | Longest (ms)           |
| -------------------------------------- | ----------------------------- | -------------------------------------------- | ---------------------- | -------------------- | ---------------------- |
| no time limit written                  | Leyyo                         | 500: 800                                     | 2 (2 to 3)             | 3 (3 to 4)           | 9 (8 to 12)            |
| no time limit written                  | Nest                          | 200: 800                                     | 30005 (30004 to 30005) | 30007                | 30014 (30012 to 30015) |
| time limit                             | Leyyo                         | 504: 800                                     | 2004                   | 2007 (2006 to 2007)  | 2012 (2011 to 2013)    |
| time limit                             | Nest                          | 500: 800                                     | 2004 (2003 to 2004)    | 2007 (2006 to 2007)  | 2011 (2009 to 2011)    |
| time limit, 2 retries                  | Leyyo                         | 504: 800                                     | 6307 (6303 to 6316)    | 6526 (6511 to 6528)  | 6596 (6594 to 6601)    |
| time limit, 2 retries                  | Nest, rxjs by hand            | 500: 800                                     | 6305 (6303 to 6308)    | 6521 (6519 to 6534)  | 6599 (6590 to 6601)    |
| time limit, 2 retries                  | Nest, axios-retry             | 500: 800                                     | 6670 (6669 to 6670)    | 6711 (6711 to 6712)  | 6728 (6727 to 6731)    |
| time limit, 2 retries, circuit breaker | Leyyo                         | 503: 750, 504: 50                            | 2                      | 2066 (2052 to 2067)  | 4320 (4107 to 4538)    |
| time limit, 2 retries, circuit breaker | Nest, axios-retry and opossum | 500: 232 (230 to 232), 503: 568 (568 to 570) | 2                      | 6698 (6696 to 6699)  | 6728 (6727 to 6730)    |
| time limit                             | Leyyo on axios                | 504: 800                                     | 2004                   | 2006 (2006 to 2007)  | 2016 (2012 to 2018)    |
| time limit, 2 retries                  | Leyyo on axios                | 504: 800                                     | 6305 (6301 to 6311)    | 6522 (6506 to 6526)  | 6598 (6587 to 6599)    |
| time limit, 2 retries, circuit breaker | Leyyo on axios                | 503: 749, 504: 51                            | 2                      | 2057 (2050 to 2061)  | 4376 (4258 to 4429)    |

- Without a time limit the two sides do opposite things: Leyyo answers all 800 calls with a 500 in 2 ms and sends nothing; NestJS answers all 800 with a 200, each after the whole hang of 30 s.
- With a time limit the wait is equal: a median of 2004 ms and a 95th percentile of 2007 ms on both sides. The status differs: 504 on Leyyo, 500 on NestJS.
- With two retries Leyyo and the hand-written rxjs retry are equal, the ranges overlapping: 6307 ms (6303 to 6316) and 6305 ms (6303 to 6308) at the median, 6526 ms and 6521 ms at the 95th percentile. In the run of 2026-12-10 rxjs was 7 ms shorter with the ranges 1 ms apart. axios-retry takes 6670 ms, about 365 ms longer: its waits are 200 ms and 400 ms plus up to 20 %, not a random time up to them (see the last table).
- With the breaker half of the callers have their answer in 2 ms on both sides (the median). The slower callers differ: the 95th percentile is 2066 ms on Leyyo and 6698 ms with opossum, the longest wait 4320 ms and 6728 ms. On Leyyo 50 calls waited a time limit and got a 504, and 750 were refused with a 503 (before `@leyyo/http` 2.0.55 all 800 were a 503, finding 5); with opossum 232 calls went through their three tries and got a 500, and 568 were refused with a 503.
- On axios the Leyyo rows are those on `fetch`, within their ranges.

### What piles up

| Protection                             | Row                           | Most calls waiting in the shop | Most requests held at the warehouse | Requests at the warehouse per call | Canceled by the shop | Answered by the warehouse after the hang | Still held when the last caller had its answer |
| -------------------------------------- | ----------------------------- | ------------------------------ | ----------------------------------- | ---------------------------------- | -------------------- | ---------------------------------------- | ---------------------------------------------- |
| no time limit written                  | Leyyo                         | 1                              | 0                                   | 0                                  | 0                    | 0                                        | 0                                              |
| no time limit written                  | Nest                          | 601                            | 600                                 | 1                                  | 0                    | 800                                      | 0                                              |
| time limit                             | Leyyo                         | 41                             | 41 (40 to 41)                       | 1                                  | 800                  | 0                                        | 0                                              |
| time limit                             | Nest                          | 41                             | 41 (40 to 41)                       | 1                                  | 800                  | 0                                        | 0                                              |
| time limit, 2 retries                  | Leyyo                         | 130 (130 to 131)               | 126 (125 to 127)                    | 3                                  | 2400                 | 0                                        | 0                                              |
| time limit, 2 retries                  | Nest, rxjs by hand            | 130                            | 125                                 | 3                                  | 2400                 | 0                                        | 0                                              |
| time limit, 2 retries                  | Nest, axios-retry             | 135                            | 122                                 | 3                                  | 2400                 | 0                                        | 0                                              |
| time limit, 2 retries, circuit breaker | Leyyo                         | 45                             | 41 (40 to 41)                       | 0.07 (0.06 to 0.07)                | 52 (51 to 53)        | 0                                        | 0                                              |
| time limit, 2 retries, circuit breaker | Nest, axios-retry and opossum | 135                            | 121 (121 to 122)                    | 0.87 (0.86 to 0.87)                | 696 (690 to 696)     | 0                                        | 0                                              |
| time limit                             | Leyyo on axios                | 41                             | 40                                  | 1                                  | 800                  | 0                                        | 0                                              |
| time limit, 2 retries                  | Leyyo on axios                | 130 (130 to 131)               | 126 (125 to 126)                    | 3                                  | 2400                 | 0                                        | 0                                              |
| time limit, 2 retries, circuit breaker | Leyyo on axios                | 46 (45 to 46)                  | 42 (41 to 42)                       | 0.07                               | 54                   | 0                                        | 0                                              |

- Without a time limit NestJS holds 600 requests at the warehouse and 601 callers in the shop: 20 a second for the 30 s of the hang. All 800 were answered by the warehouse after the hang, none canceled. The Leyyo row sent nothing.
- With a time limit the pile is equal: 41 callers waiting and 41 (40 to 41) requests held on both sides, all 800 canceled by the shop.
- With retries the pile is equal between Leyyo and the rxjs retry (130 waiting; 126 and 125 held, the ranges overlapping; 2400 requests, all canceled); axios-retry has 135 waiting, as its calls take longer, and 122 held.
- With the breaker Leyyo sent 52 requests for 800 calls (0.07 a call) and its pile stopped at 45 waiting and 41 held, the size of the pile of the time limit row. opossum sent 696 requests (0.87 a call) and its pile reached 135 waiting and 121 held, the same as the axios-retry row without a breaker: it opened after the pile was full (see "Failing fast and coming back").
- No row left a request held at the warehouse once the last caller had its answer.

### Memory and log of the shop

| Protection                             | Row                           | RSS before the load (MiB) | Highest RSS (MiB)      | RSS after the recovery (MiB) | Log written per call (bytes) |
| -------------------------------------- | ----------------------------- | ------------------------- | ---------------------- | ---------------------------- | ---------------------------- |
| no time limit written                  | Leyyo                         | 113.9 (112.7 to 115.5)    | 160.2 (157.7 to 161.1) | 160.3 (157.7 to 161.2)       | 2620                         |
| no time limit written                  | Nest                          | 129.7 (125.1 to 130.5)    | 194 (192.8 to 199.4)   | 194 (192.8 to 199.4)         | 0                            |
| time limit                             | Leyyo                         | 147.4 (144.7 to 148.3)    | 211.8 (210.3 to 212.8) | 211.8 (210.3 to 212.8)       | 1004                         |
| time limit                             | Nest                          | 127.3 (124.9 to 129.5)    | 180.3 (180 to 180.5)   | 180.3 (180 to 180.5)         | 17693 (17693 to 17694)       |
| time limit, 2 retries                  | Leyyo                         | 147.4 (146.2 to 151.8)    | 274.7 (270.9 to 278.6) | 274.7 (270.9 to 278.6)       | 996                          |
| time limit, 2 retries                  | Nest, rxjs by hand            | 125.9 (124.8 to 126.3)    | 253.8 (248.9 to 257)   | 253.8 (248.9 to 257)         | 18927 (18923 to 18928)       |
| time limit, 2 retries                  | Nest, axios-retry             | 125.1 (124.8 to 132)      | 252.3 (248.4 to 252.9) | 252.9 (248.4 to 254.4)       | 19742 (19740 to 19746)       |
| time limit, 2 retries, circuit breaker | Leyyo                         | 146.9 (144.1 to 148.6)    | 173.5 (168.3 to 177.3) | 173.5 (168.3 to 177.3)       | 638                          |
| time limit, 2 retries, circuit breaker | Nest, axios-retry and opossum | 127.3 (125.7 to 128.4)    | 184.9 (182.6 to 185.2) | 184.9 (182.6 to 185.3)       | 5604 (5555 to 5608)          |
| time limit                             | Leyyo on axios                | 122.3 (121.1 to 127)      | 186.6 (184.2 to 190.1) | 186.7 (184.2 to 190.1)       | 1004                         |
| time limit, 2 retries                  | Leyyo on axios                | 123.9 (123.1 to 125.8)    | 257.9 (253.5 to 258.4) | 257.9 (253.5 to 258.4)       | 996                          |
| time limit, 2 retries, circuit breaker | Leyyo on axios                | 123.2 (120.1 to 123.7)    | 149.4 (147 to 152)     | 149.4 (147 to 152)           | 638                          |

- Before the load, on its default client, Leyyo is the larger process in every row that sends a call: 146.9 to 147.4 MiB against 125.1 to 127.3 MiB on NestJS, about 20 MiB more, the ranges apart. On axios Leyyo has 122.3 to 123.9 MiB: 5 MiB below NestJS with a time limit, the ranges overlapping, so equal. The Leyyo row without a time limit starts at 113.9 MiB, 16 MiB below NestJS: its warm-up calls were refused too, so it had sent nothing.
- Highest RSS with a time limit: NestJS is lower, 180.3 MiB against 211.8 MiB on Leyyo's default client (31.5 MiB less). On axios Leyyo has 186.6 MiB (184.2 to 190.1), still 6.3 MiB above NestJS (180 to 180.5), the ranges apart.
- Highest RSS with retries: NestJS is lower, 253.8 MiB (rxjs) and 252.3 MiB (axios-retry) against 274.7 MiB on Leyyo's default client (21 and 22 MiB less, the ranges apart). On axios Leyyo has 257.9 MiB (253.5 to 258.4), which overlaps the rxjs row (248.9 to 257) and lies above the axios-retry row (248.4 to 252.9).
- Highest RSS with the breaker: Leyyo is lower on both clients, 173.5 MiB on `fetch` and 149.4 MiB on axios against 184.9 MiB with opossum, which held 121 requests against 41.
- Highest RSS without a time limit: Leyyo is lower, 160.2 MiB against 194 MiB: it sent nothing, and NestJS held up to 600 requests.
- No process gave memory back within the run: the RSS after the recovery is the highest RSS of the load, or up to 1.5 MiB above it.
- Log per call: with a time limit Leyyo writes 1004 bytes and NestJS 17693, the whole `AxiosError`; over the 800 calls of a run that is 0.8 MB against 14.2 MB. With retries 996 bytes against 18927 (rxjs) and 19742 (axios-retry): the tries add no line on either side (finding 1). Without a time limit NestJS writes nothing and Leyyo 2620 bytes for every refused call. With the breaker Leyyo writes 638 bytes a call on average, a `warn` line for each of the 750 refused calls included (2093 bytes on 2026-12-10, when a refused call wrote its stack; finding 3); opossum 5604 bytes a call on average, which is the `AxiosError` of the calls that ran out of time and nothing for the 568 refused ones.

#### The memory over the runs

The highest RSS in MiB, the median of three runs, from the files in `results/`. The run of
2026-12-10 had a load average of 10 to 11; the others are recorded as run alone.

| Protection                             | Row                           | 2026-12-06 | 2026-12-10 | 2026-12-14 | 2026-12-27 | 2026-12-29 |
| -------------------------------------- | ----------------------------- | ---------- | ---------- | ---------- | ---------- | ---------- |
| time limit                             | Leyyo                         | 198.6      | 234.2      | 201.3      | 211.3      | 211.8      |
| time limit                             | Leyyo on axios                | -          | -          | 172        | 185.6      | 186.6      |
| time limit                             | Nest                          | 175.1      | 186.8      | 182.2      | 180        | 180.3      |
| time limit, 2 retries                  | Leyyo                         | 237.4      | 275.4      | 268.3      | 274.5      | 274.7      |
| time limit, 2 retries                  | Leyyo on axios                | -          | -          | 253        | 257.6      | 257.9      |
| time limit, 2 retries                  | Nest, rxjs by hand            | 242.2      | 252.9      | 255.1      | 254.5      | 253.8      |
| time limit, 2 retries, circuit breaker | Leyyo                         | 202.2      | 206.5      | 172.8      | 174.5      | 173.5      |
| time limit, 2 retries, circuit breaker | Leyyo on axios                | -          | -          | 145        | 148.9      | 149.4      |
| time limit, 2 retries, circuit breaker | Nest, axios-retry and opossum | 183.4      | 187.1      | 182.6      | 183.6      | 184.9      |

- The last two runs agree within 1.3 MiB in every row. With a time limit Leyyo on axios was 10 MiB
  below NestJS on 2026-12-14 and is 6 MiB above it since 2026-12-27; what the Leyyo process gained
  between the two (13 to 14 MiB) was not measured.
- The two sections below are the earlier runs, kept as they were written; the tables above are the
  current figures.

#### Again on `@leyyo/core` 2.0.233 and `@leyyo/http` 2.0.55 (earlier run)

2026-12-14 11:02–11:26, load 3.5 to 2.5, three runs a row, every run in
`results/hung-downstream-2026-12-14.json`; the medians, the range in brackets:

| Protection                             | Row                           | RSS before the load (MiB) | Highest RSS (MiB)      | Log written per call (bytes) |
| -------------------------------------- | ----------------------------- | ------------------------- | ---------------------- | ---------------------------- |
| no time limit written                  | Leyyo                         | 103.6 (102.2 to 103.8)    | 147 (146.3 to 148.2)   | 2529                         |
| no time limit written                  | Nest                          | 126.8 (123.4 to 127.2)    | 197 (195.2 to 198.4)   | 0                            |
| time limit                             | Leyyo                         | 138.1 (135.2 to 139.5)    | 201.3 (200.9 to 203.5) | 1010                         |
| time limit                             | Nest                          | 124.3 (123.3 to 126)      | 182.2 (179.5 to 183.8) | 17719                        |
| time limit, 2 retries                  | Leyyo                         | 138.2 (137.9 to 138.3)    | 268.3 (263.9 to 268.9) | 1002                         |
| time limit, 2 retries                  | Nest, rxjs by hand            | 127.5 (125.3 to 130.8)    | 255.1 (250.4 to 257.9) | 18951                        |
| time limit, 2 retries                  | Nest, axios-retry             | 123.7 (123.1 to 129)      | 253 (247.5 to 254.7)   | 19789                        |
| time limit, 2 retries, circuit breaker | Leyyo                         | 138.2 (135.7 to 138.8)    | 172.8 (167.9 to 173.2) | 2014                         |
| time limit, 2 retries, circuit breaker | Nest, axios-retry and opossum | 124.9 (123.6 to 129.5)    | 182.6 (181.9 to 184.8) | 5591                         |

- Lower on Leyyo under the load in every row: with a time limit 201.3 MiB against 234.2 MiB on
  2026-12-10 (NestJS 182.2, 19 MiB less, where it was 47); with retries 268.3 against 275.4
  (NestJS 255.1 and 253); with the breaker 172.8 against 206.5, now **10 MiB below** NestJS's
  182.6, the ranges apart.
- Unchanged: the 30 warm-up calls. A Leyyo process that sent them is 138 MiB, one that sent
  none (the row without a time limit, whose calls are refused) 103.6 MiB: 34.5 MiB more, against
  36 to 39 MiB on 2026-12-10. NestJS is 124 to 128 MiB either way. The warm-up calls are 200s of
  a warehouse that answers and log about 1 KB each, so the error lines are not the cause.
  Found by the Leyyo side the same day: the shop of Leyyo calls the warehouse with
  `FetchProvider`, Node's `fetch`, which is undici; once the calls warm it up, V8 compiles
  undici's HTTP parser (llhttp, WebAssembly) with its optimizing tier and keeps that code. The
  NestJS shop calls through axios on `node:http` and never loads it. Checked here on Node.js
  24.22.1, a bare process and a local server that answers, 30 calls, three runs: `fetch` +55 to
  +58 MiB of RSS (+4.5 MiB of heap), the same with `node --liftoff-only` (no optimizing tier for
  WebAssembly) +23 MiB, `node:http` +6 MiB. So the gap is the HTTP stack the sample picked, not
  Leyyo's client: any process that uses `fetch` pays it, a NestJS service with `fetch` too. The
  rows "Leyyo on axios" run the same shop on `node:http`.

#### Leyyo on axios (`node:http`), the HTTP stack of the NestJS shop

`leyyo/src/axios.main.ts` is `main.ts` with `AxiosProvider` of `@leyyo/http-axios` 2.0.30 in place
of `FetchProvider`: the same routes, clients and options, the requests sent through axios on
`node:http` (measured then on axios 1.20.0, pinned by that version; since 2.0.31 the package pins 1.22.0, the
version of the NestJS shop, which the runs of 2026-12-27 and 2026-12-29 use). nvl-t991 asserts
its time limit as nvl-t904 does on fetch. The run of 2026-12-14 12:07–12:38 (load 2.9 to 2.7,
`results/hung-downstream-2026-12-14-axios.json`) measured every row, the fetch rows and NestJS
again beside the three new ones; RSS in MiB, the medians, the range in brackets:

| Protection                              | Leyyo on fetch | Leyyo on axios           | NestJS                            |
| --------------------------------------- | -------------- | ------------------------ | --------------------------------- |
| before the load, after the warm-up      | 137.2 to 138.5 | 106 to 108               | 123.3 to 130.7                    |
| highest: time limit                     | 204.1          | **172** (171.6 to 174.9) | 182.2                             |
| highest: time limit, 2 retries          | 269            | **253** (250 to 256.5)   | 254.2 (rxjs), 255.4 (axios-retry) |
| highest: time limit, 2 retries, breaker | 171.5          | **145** (145 to 149.7)   | 182.2 (axios-retry and opossum)   |

- On the same HTTP stack Leyyo was lower in every row of that run (no longer: see "The memory over the
  runs"): 10.2 MiB with a time limit, 1.2 and 2.4 MiB
  with retries (the ranges overlap: equal), 37.2 MiB with the breaker. Before the load it is
  15 to 23 MiB below NestJS.
- The 30 warm-up calls cost Leyyo about 2 MiB on axios (106 to 108 MiB against 103.6 to 105.4
  MiB for the row that sent nothing), against about 33 MiB on fetch.
- What the callers get, the requests piling up at the warehouse, the first refusal of the breaker,
  the recovery and the waits between the tries are those of the fetch rows, within their ranges.
- So for a service that calls others, Leyyo's default provider (`fetch`) cost it 30 to 40 MiB of
  RSS before the load in that run (25 MiB on 2026-12-29), which a NestJS service on `@nestjs/axios`
  does not pay.

### Failing fast and coming back

| Protection                             | Row                           | First call refused without being sent (ms after the load began) | First 200 after the warehouse answers again (ms) | Time until the last caller had its answer after the load ended (ms) |
| -------------------------------------- | ----------------------------- | --------------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------- |
| no time limit written                  | Leyyo                         | 2 (2 to 3)                                                      | no 200                                           | 3 (2 to 3)                                                          |
| no time limit written                  | Nest                          | none                                                            | 2 (2 to 3)                                       | 30004 (30004 to 30010)                                              |
| time limit                             | Leyyo                         | none                                                            | 5 (3 to 5)                                       | 2005 (2004 to 2007)                                                 |
| time limit                             | Nest                          | none                                                            | 4 (4 to 5)                                       | 2005 (2003 to 2007)                                                 |
| time limit, 2 retries                  | Leyyo                         | none                                                            | 4 (2 to 4)                                       | 6387 (6338 to 6484)                                                 |
| time limit, 2 retries                  | Nest, rxjs by hand            | none                                                            | 3 (3 to 4)                                       | 6377 (6364 to 6393)                                                 |
| time limit, 2 retries                  | Nest, axios-retry             | none                                                            | 3 (2 to 4)                                       | 6651 (6632 to 6674)                                                 |
| time limit, 2 retries, circuit breaker | Leyyo                         | 2202 (2202 to 2203)                                             | 8638 (8395 to 8640)                              | 2                                                                   |
| time limit, 2 retries, circuit breaker | Nest, axios-retry and opossum | 11500 (11400 to 11505)                                          | 10137 (9881 to 10148)                            | 4873 (4851 to 4902)                                                 |
| time limit                             | Leyyo on axios                | none                                                            | 4 (2 to 5)                                       | 2006 (2005 to 2006)                                                 |
| time limit, 2 retries                  | Leyyo on axios                | none                                                            | 4 (3 to 4)                                       | 6273 (6253 to 6452)                                                 |
| time limit, 2 retries, circuit breaker | Leyyo on axios                | 2251 (2250 to 2251)                                             | 8616 (8380 to 8644)                              | 2 (1 to 3)                                                          |

- Leyyo's circuit refused its first call 2202 ms (2202 to 2203) after the load began, one time limit and a few failed tries later; opossum's 11500 ms (11400 to 11505) after it began, 9.3 s later. What each breaker counts is in "What the numbers do not say".
- Without a breaker every row that sends its calls answers 200 at the first call after the warehouse answers again (2 to 5 ms, the ranges overlapping). With a breaker the first 200 waits for the open time to pass: 8638 ms on Leyyo, 10137 ms with opossum. That time depends on when the circuit last opened before the warehouse came back, not only on the breaker.
- After the load ended the last caller waited as long as one call takes: 2005 ms with a time limit on both sides (equal), 6387 ms (6338 to 6484) on Leyyo and 6377 ms (6364 to 6393) with rxjs for the retries (equal, the ranges overlap), 6651 ms with axios-retry. With the breaker Leyyo had no caller waiting when the load ended (2 ms); the last caller of the opossum row had its answer 4873 ms after it.

### The waits between the tries (jitter)

| Protection                             | Row                           | Wait before the second try (ms) | Wait before the third try (ms) |
| -------------------------------------- | ----------------------------- | ------------------------------- | ------------------------------ |
| time limit, 2 retries                  | Leyyo                         | 0 to 203, median 103            | 0 to 407, median 203           |
| time limit, 2 retries                  | Nest, rxjs by hand            | 0 to 207, median 105            | 2 to 407, median 200           |
| time limit, 2 retries                  | Nest, axios-retry             | 198 to 247, median 223          | 401 to 487, median 443         |
| time limit, 2 retries, circuit breaker | Leyyo                         | 7 to 165, median 36             | no such try                    |
| time limit, 2 retries, circuit breaker | Nest, axios-retry and opossum | 198 to 245, median 222          | 402 to 485, median 442         |
| time limit, 2 retries                  | Leyyo on axios                | 0 to 204, median 98             | 2 to 405, median 199           |
| time limit, 2 retries, circuit breaker | Leyyo on axios                | 42 to 142, median 77            | no such try                    |

- Leyyo's default and the jitter line written by hand for rxjs give the same waits: anything from 0 to the delay (200 ms, then 400 ms), with the median at about half of it (103 and 203 ms, 105 and 200 ms).
- `exponentialDelay` of axios-retry waits the delay plus up to 20 %: 198 to 247 ms and 401 to 487 ms. Its callers are spread over about 50 and 90 ms, those of full jitter over 200 and 400 ms; it waits about 120 and 240 ms longer at the median.
- The waits are read from the arrivals at the warehouse, so they hold the lateness of the timers too: a few values lie outside the nominal range (207 for 200, 407 for 400, 247 for 240, 487 for 480, 198 for 200).
- In the Leyyo breaker row one to three calls a run had a second try before the circuit opened (7 to 165 ms after the time limit over the three runs), and no call had a third: the range is that of six waits, not of the jitter.

### What the numbers do not say

- One machine, loopback, three processes on it: the times are those of timers, not of a network.
  The load generator and the warehouse share the CPU with the shop.
- The memory is the resident memory of the whole process read by `ps`, not the heap; 800 calls
  are a small pile. A row whose memory does not come back within the run is not shown to leak.
- The two breakers do not count the same thing with the same numbers. Leyyo counts tries over
  its last 10 outcomes; opossum counts whole calls, and its error rate is the failures divided
  by all the calls it was given in a rolling window of 10 seconds (`stats.failures / stats.fires`
  in its code), calls that have not ended yet included. With a steady arrival and calls that
  take seconds to fail, that rate stays low; the tables show whether and when each breaker
  opened under this load, not which is the better breaker for another one.
- The row without a time limit on the Leyyo side sends nothing: its numbers are those of a
  refusal, not of a protection.
- The first waits are not the same setting: Leyyo and the rxjs retry wait a random time up to
  200 ms and then up to 400 ms (full jitter); `exponentialDelay` of axios-retry waits 200 ms and
  then 400 ms plus up to 20 % (its factor of 100 ms is its default).
- The log is counted in bytes written to a pipe; a log shipper, a file or a terminal cost
  differently.

### Measured again alone (2026-12-27)

An earlier run, kept as it was written; the run of 2026-12-29 above repeats it.

`node workspaces/hung-downstream/commands/measure.cjs` from 17:37 at a load average of 2.31 (the
protocol's threshold of 4), 3 runs a row, `@leyyo/core` 2.0.319, `@leyyo/server` 2.0.168; every
run in `results/hung-downstream-2026-12-27.json`. The answers, the waits, what piles up and the
recovery are as on 2026-12-10. The memory of the shop, in MiB:

| Protection                             | Row            | RSS before the load | Highest RSS         |
| -------------------------------------- | -------------- | ------------------- | ------------------- |
| time limit                             | Leyyo          | 147.5 (146.4–149.4) | 211.3 (211.1–212.8) |
| time limit                             | Leyyo on axios | 120.6 (119.7–122.3) | 185.6 (184.9–186.4) |
| time limit                             | Nest           | 127.2 (124–127.7)   | 180 (179.8–183.7)   |
| time limit, 2 retries                  | Leyyo          | 147.3 (145.7–147.5) | 274.5 (274.5–281)   |
| time limit, 2 retries                  | Leyyo on axios | 122.6 (121.2–122.8) | 257.6 (256.9–264.1) |
| time limit, 2 retries                  | Nest, rxjs     | 127 (125.3–131)     | 254.5 (251–254.9)   |
| time limit, 2 retries, circuit breaker | Leyyo          | 144.2 (143.3–149.5) | 174.5 (170.5–178.7) |
| time limit, 2 retries, circuit breaker | Leyyo on axios | 122.5 (122–123.2)   | 148.9 (145.8–149)   |
| time limit, 2 retries, circuit breaker | Nest, opossum  | 127.9 (125.8–131.6) | 183.6 (183.5–187.6) |

- With a time limit the highest RSS is 211.3 against 180 MiB, where it was 234.2 against 186.8:
  31 MiB more, where it was 47. With the breaker Leyyo stays below NestJS (174.5 against 183.6).
- The gap is the HTTP client. The same Leyyo application on `@leyyo/http-axios`, the client
  NestJS uses, is 120.6 MiB before the load and 185.6 at the highest, 6 MiB above NestJS; on the
  default `@leyyo/http-fetch` it is 147.5 and 211.3. Node.js's `fetch` (undici) holds about
  27 MiB more than axios on `node:http` once it has sent its first calls, and keeps them.
- A call that timed out writes 1,010 bytes of log on Leyyo against 17,717 on NestJS (its stack
  and the axios error). A call refused for having no time limit writes 2,680 bytes on Leyyo; NestJS
  sends it and writes nothing (0 bytes).

## Where NestJS is ahead or equal

With `@nestjs/resilience`, the official package since 2026-12 (nvl-t1089 to nvl-t1093):

- **Equal: the design.** Time limit, retries with full jitter and a breaker are options of one
  policy on both sides, the retry outside the breaker so every try is recorded, the breaker's
  numbers the same; the counts at the warehouse are Leyyo's in every scenario (four requests open
  it, two trial calls when half open, 40, 120 and at most 40 requests in a burst).
- **Equal: the answers have a name.** 504 with `code: "TIMEOUT"` and 503 with
  `code: "CIRCUIT_OPEN"`, mapped by the package for every handler (nvl-t1089, nvl-t1092); Leyyo
  answers `leyyo.core.GatewayTimeoutError` and `leyyo.core.ServiceUnavailableError` (nvl-t904,
  nvl-t908).
- **Ahead: the 503 of an open breaker has `Retry-After`** (nvl-t1092); Leyyo's has none (finding
  2 below).
- **Ahead: nothing is logged for a refused call** (nvl-t1092); Leyyo writes a `warn` line
  without a stack for each (finding 3).
- **Ahead: `@Retry()` on a `POST` handler is said at the start**: one `WARN` names the handler and
  the fix, and the `POST` goes once (nvl-t1091). Leyyo refuses a `POST` retry too, but at the
  call, with a 500 (nvl-t906).
- **Behind: a time limit forgotten in a preset is silent** (nvl-t1090): the try waits as long as
  the warehouse; Leyyo refuses the call with a developer error that says where to give it
  (nvl-t903).
- **Equal: a retry written by hand around a `POST` sends it three times on both sides.** The
  policy run in a service (nvl-t1091) and Leyyo's `retryTool.run` of `@leyyo/util-retry` around the
  same call (nvl-t1131) are generic retries of a work and do not know it is a `POST`. The checks
  of the method sit where the method is known, on both sides: the handler's `@Retry()` here
  (nvl-t1091), the retry option of Leyyo's HTTP client there (nvl-t906).
- **Behind: nothing is logged for a call that ran out of time, nor when the breaker opens or
  closes** (nvl-t1089, nvl-t1092): the 504 and 503 are `HttpException`s, which NestJS does not
  log, and the package logs no state change; a listener on `ResilienceEvents` would. Leyyo logs
  the failed call, `circuit opened` and `circuit closed` (nvl-t904, nvl-t908, nvl-t909).
- **Different: the call whose try opened the breaker** is a 503, the error of its last try; Leyyo
  answers it 504, the time-out it waited for (nvl-t908, nvl-t1092).
- **Ahead: the application is shorter**: 154 lines in 9 files, 35 of them the presets, against
  175 in 12 on Leyyo; the client is 48 lines against 42.

Against the rows below, written before the package: it replaces the 20 lines of rxjs and the
community packages, and its breaker counts tries, not calls (nvl-t918).

The order of the breaker and the retry is fixed on Leyyo's client and in the official package:
the retry outside the breaker, so every try is recorded and an open breaker stops the tries
(`CANONICAL_ORDER` of `@nestjs/resilience`). Neither lets a policy put the breaker outside; the
rows of opossum below do, because opossum wraps the whole call and axios-retry runs inside it.
That order is the community setup as its documentation composes it, not a choice of this
comparison, and the official rows above are the ones that score.

- **Equal: a time limit cancels the request at the warehouse** on both sides, and nothing stays
  open (nvl-t904, nvl-t913).
- **Equal: the hand-written rxjs retry sends the same three tries of a `GET`** as Leyyo's
  option (nvl-t905, nvl-t914); it costs 20 lines instead of one, and it repeats a `POST`
  (nvl-t914), as a retry written by hand around the call does on Leyyo (nvl-t1131).
- **Equal: axios-retry does not repeat a `POST`** (nvl-t916), as Leyyo's client does not
  (nvl-t906).
- **Equal: an open breaker sends nothing**, on Leyyo and on opossum (nvl-t908, nvl-t918), and
  both close again once the warehouse answers (nvl-t909, nvl-t918).
- **Equal: both processes stay up and answer** after every burst, with their memory under three
  times the start (nvl-t911, nvl-t915, nvl-t918).
- **Ahead: the application as a whole is shorter** on the NestJS side, 126 lines in 9 files
  against 153 in 12 on the same work, without the breaker; with it 154 (`@nestjs/resilience`) and
  159 (the community row) against 175. Up to 2026-12-27 this said 199 in 13, a count that held
  routes no NestJS row has.
- **Ahead: a refused call writes no log line** with opossum and the mapping to a 503 (nvl-t918);
  Leyyo writes a `warn` line, the error's name and reason without a stack, for every call an open
  circuit refuses (nvl-t908; an `error` line with the whole error before `@leyyo/server` of
  2026-12-24).
- **Equal, measured: a time limit.** The callers wait 2004 ms on both sides, 41 callers wait on both sides and 40 or 41 requests are held, all 800 requests are canceled, and the last caller has its answer 2005 ms after the load ended on both.
- **Equal, measured: the hand-written rxjs retry and Leyyo's option.** 6305 ms and 6307 ms at the median, the ranges overlapping (7 ms apart with separate ranges on 2026-12-10); the 95th percentile and the longest wait overlap, 130 callers wait and 125 and 126 requests are held, 2400 requests are all canceled, and the waits between the tries are the same (0 to about 200 ms, then 0 to about 400 ms). The highest RSS is not equal; see the memory below.
- **Equal, measured: coming back without a breaker.** Every row that sends its calls answers 200 at the first call after the warehouse answers again, 2 to 5 ms.
- **Ahead, measured: the memory of the process with a time limit and with retries, against Leyyo's default client.** Before the load NestJS has 125.1 to 127.3 MiB against 146.9 to 147.4 MiB on Leyyo. Its highest RSS is lower with a time limit (180.3 MiB against 211.8 MiB) and with retries (253.8 MiB and 252.3 MiB against 274.7 MiB), the ranges apart. Against Leyyo on axios it is 6.3 MiB lower with a time limit, equal with the rxjs retry and equal before the load. With the breaker (173.5 MiB against 184.9 MiB) and without a time limit (160.2 MiB against 194 MiB, having sent nothing) Leyyo is the lower one.
- **Ahead, measured: the log of a refused call.** The 568 calls opossum refused wrote nothing; each of the 750 calls Leyyo's open circuit refused wrote a `warn` line. Over the whole run the Leyyo row still wrote less (638 bytes a call against 5604), because the 232 NestJS calls that ran out of time wrote their `AxiosError`.
- **Different, measured: no time limit written.** All 800 NestJS callers got their 200, each after 30 s, with 600 requests held at the warehouse and no log line; all 800 Leyyo callers got a 500 in 2 ms and 2620 bytes of log each.

## Findings on the Leyyo side

1. **A retried request writes no log line** (nvl-t905): the three tries of a call leave one
   `handler failed` line, for the last try; a call that got its answer on the second or third
   try leaves nothing. `@Retryable` of `@leyyo/util-retry` warns `tried again` for every try (its
   README); the `retry` of `HttpClient` does not, and its README names no line. What tells a
   developer that the warehouse answers only every third try are the metrics of `@leyyo/app-infra`
   (not measured here).
2. **The 503 of an open circuit has no `Retry-After` header** (nvl-t908), though the error holds
   the time (`"params":{"name":"warehouse","retryAfterMs":1383}` in the log, "try again in 1383
   ms"), and the body is masked to `Service unavailable`: the caller of the shop cannot tell an
   open circuit from another 503, nor when to come back.
3. **Every call an open circuit refuses is logged, at `warn`** (nvl-t908):
   `"level":"warn","logger":"QuotesController","message":"handler refused the call"`, with
   `"error":"leyyo.util.circuit.CircuitOpenError"` and its reason, no stack (an `error` line with
   the whole error up to `@leyyo/server` of 2026-12-24). While the circuit is open that is still
   one line per caller, for a state the `circuit opened` warning already told once; opossum with
   the mapping writes none.
4. **A client without a time limit is found at its first call, not at the start** (nvl-t903):
   the application starts, and the developer error `leyyo.http.client.missing-timeout` comes
   with the first request of that client. Documented ("without any, the request is a developer
   error"), and a request may still bring its own `timeoutMs`; a route that is called rarely
   shows it late.
5. **Fixed in `@leyyo/http` 2.0.55: the call whose try opened the circuit was answered 503, not
   504** (nvl-t908). Its first try runs out of time and opens the circuit; its retry meets the
   open circuit, and the call now answers the failure it waited for, 504
   `leyyo.core.GatewayTimeoutError`. Was: the error of the last try, the circuit's 503, so the
   caller waited one time limit for a 503. The calls that come while it is open are 503 at once,
   as before.

## Left as it is, on purpose

- **The config is a class of typed keys.** `WarehouseConfig` takes 13 lines against the 6 of
  `warehouseOptions`; each key has a type, so `WAREHOUSE_TIMEOUT_MS=2s` stops the start with the
  key's name, where `Number('2s')` gives `NaN` and the NestJS application starts with it. The
  four doc comments are the text of the keys in the config reference.
- **The server and the client are attached, not imported by the framework.** `ShopAppSetup` and
  `HttpClientSetup` take 18 lines: Leyyo chooses no HTTP server and no `fetch` for the
  application, so the same code runs on `node:http`, axios (`axios.main.ts`) or another provider;
  NestJS has Express and its `HttpService` built in.
- **A call refused by an open circuit writes one `warn` line**, its error's name and reason
  without a stack (nvl-t908): an open circuit is something the team looks at, and a refused call
  that leaves no trace hides it.

## Not measured

- **`@RemoteService` and `@Remote`** of `@leyyo/util-remote`: the README says they take the same
  `timeoutMs`, `retry` and `circuit`; here the options are on `HttpClient`. `workspaces/sdk` runs
  `@Remote` with a time limit.
- **The measurement on `@nestjs/resilience`**: the times, the pile under a steady load and the
  memory of the official row are to measure alone; only the suite ran (2026-12-25).
- **The decorators on a `GET` handler** (`@Retry()`, `@Timeout()`, `@CircuitBreaker()` on the
  route): the official row runs the presets inside the client; only the `POST` route has the
  decorators.
- **nestjs-resilience** 4.0.1 (a NestJS package with retry, timeout and circuit breaker
  strategies, peer range up to NestJS 12) and **cockatiel**: other community choices; only
  axios-retry and opossum ran.
- **The Fastify adapter**: the calls to the warehouse go through axios on both adapters;
  `workspaces/abort` found no difference between them for outgoing calls (nvl-t561).
- **The other providers** of `@leyyo/http`: `@leyyo/http-node` (on `node:http`, without a library),
  undici, got, ky, superagent; only `@leyyo/http-fetch` and `@leyyo/http-axios` ran.
- **A warehouse that does not accept connections, answers 503 or answers slowly but in time**,
  and `Retry-After` from the warehouse: here it accepts and holds.
- **A half-open connection**: a warehouse gone without closing its sockets (its pod killed, the
  network cut), with a socket of the keep-alive pool reused after it. The hanging warehouse here
  keeps its connections open, which the client sees the same way until its time limit; that a
  reused dead socket ends at the time limit too, and is not taken again, was not run.
- **The metrics** of the retries and of the circuit (`http_client_requests_total` of
  `@leyyo/app-infra`, a Prometheus listener on opossum's events).
- **opossum's half-open state with the warehouse still hanging**, and its `abortController`
  option.
- **A retry of a `POST` with an idempotency key** (`retry: { times: 2, methods: ['POST'] }`); see
  `workspaces/idempotency`.
- The times, the pile under a steady load and the memory: the measurement command; the suite
  asserts counts and statuses only.
