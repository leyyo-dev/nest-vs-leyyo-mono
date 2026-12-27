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
npm test -w @leyyo/nest-vs-leyyo-hung-downstream               # about 30 seconds
node workspaces/hung-downstream/commands/measure.cjs           # about 30 minutes, alone on the machine
```

It needs no container.

Tested (2026-12-04): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/core`, `@nestjs/common` and
`@nestjs/platform-express` 12.6.3 (Express 5.3.0), `@nestjs/axios` 12.0.2 on axios 1.22.0, rxjs
7.8.2; the community row axios-retry 4.5.0 and opossum 10.0.0; `@leyyo/core` 2.0.167,
`@leyyo/server` 2.0.77 on `@leyyo/server-node` 2.0.22, `@leyyo/http` 2.0.50 on `@leyyo/http-fetch`
2.0.27, `@leyyo/util-retry` 2.0.10, `@leyyo/util-circuit` 2.0.11, `@leyyo/common-http` 2.0.67,
`@leyyo/security` 2.0.33.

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

`commands/measure.cjs` runs nine rows: Leyyo and Nest without a time limit, with one, with
retries (Nest twice: rxjs by hand and axios-retry told to try a timeout again), and with the
circuit breaker (Leyyo, and Nest with axios-retry and opossum).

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

The real run takes about 30 minutes (27 runs of 50 to 90 seconds) and wants the machine to
itself: nothing else that loads the CPU, and no other topic's measurement beside it. `--quick`
(a hang of 2 seconds, 3 seconds of load, one run, about a minute) only proves that the command
works. Every run is written to `results/hung-downstream-<date>.json` with the Node.js version,
the platform, the CPU model, the package versions and the parameters. It writes no large file.

```sh
node workspaces/hung-downstream/commands/measure.cjs [--quick] [--runs 3] [--no-build] [--only leyyo-breaker,nest-none] [--rate 20] [--load-s 40]
```

Run on 2026-12-10: Node.js 24.22.1, darwin 24.2.0 arm64, Apple M3 Max (16 cores, 64 GB); TypeScript 6.0.3; `@nestjs/core`, `@nestjs/common` and `@nestjs/platform-express` 12.6.3 (Express 5.3.0), `@nestjs/axios` 12.0.2 on axios 1.22.0, rxjs 7.8.2, axios-retry 4.5.0, opossum 10.0.0; `@leyyo/core` 2.0.168, `@leyyo/server` 2.0.78 on `@leyyo/server-node` 2.0.23, `@leyyo/http` 2.0.50 on `@leyyo/http-fetch` 2.0.27, `@leyyo/util-retry` 2.0.13, `@leyyo/util-circuit` 2.0.13, `@leyyo/common-http` 2.0.67, `@leyyo/security` 2.0.34. The machine was not idle: its load average was about 10 on 16 cores when the run started and about 11 when it ended, so the run did not have the machine to itself as the method asks. The warehouse holds a request 30 s; 20 calls a second for 40 s (800 calls a run); time limit 2000 ms a try; retry delay 200 ms; circuit open 10 s; 3 runs a row. A cell is the median of the runs, with the lowest and highest in brackets when they differ. Every run: `results/hung-downstream-2026-12-10.json`. The measurement was repeated because the memory rows of the run of 2026-12-06 (`results/hung-downstream-2026-12-06.json`) were in doubt; what repeated and what did not is below the memory table.

### What the callers of the shop get

| Protection                             | Row                           | Answers by status                            | Median wait (ms)       | 95th percentile (ms)   | Longest (ms)           |
| -------------------------------------- | ----------------------------- | -------------------------------------------- | ---------------------- | ---------------------- | ---------------------- |
| no time limit written                  | Leyyo                         | 500: 800                                     | 2 (1 to 2)             | 3 (2 to 3)             | 13 (4 to 15)           |
| no time limit written                  | Nest                          | 200: 800                                     | 30003 (30002 to 30003) | 30005 (30003 to 30005) | 30010 (30010 to 30014) |
| time limit                             | Leyyo                         | 504: 800                                     | 2002                   | 2005 (2005 to 2006)    | 2018 (2009 to 2020)    |
| time limit                             | Nest                          | 500: 800                                     | 2002 (2002 to 2003)    | 2005 (2005 to 2006)    | 2011 (2010 to 2021)    |
| time limit, 2 retries                  | Leyyo                         | 504: 800                                     | 6309 (6308 to 6313)    | 6515 (6510 to 6533)    | 6593 (6591 to 6593)    |
| time limit, 2 retries                  | Nest, rxjs by hand            | 500: 800                                     | 6302 (6301 to 6307)    | 6521 (6518 to 6523)    | 6595 (6588 to 6599)    |
| time limit, 2 retries                  | Nest, axios-retry             | 500: 800                                     | 6666 (6665 to 6666)    | 6708 (6707 to 6710)    | 6723 (6722 to 6727)    |
| time limit, 2 retries, circuit breaker | Leyyo                         | 503: 800                                     | 1 (1 to 2)             | 2039 (2038 to 2065)    | 4438 (4294 to 4467)    |
| time limit, 2 retries, circuit breaker | Nest, axios-retry and opossum | 500: 230 (230 to 231), 503: 570 (569 to 570) | 1                      | 6691 (6690 to 6693)    | 6723 (6719 to 6724)    |

- Without a time limit the two sides do opposite things: Leyyo answers all 800 calls with a 500 in 2 ms and sends nothing; NestJS answers all 800 with a 200, each after the whole hang of 30 s.
- With a time limit the wait is equal: a median of 2002 ms on both sides (2002 ms in every Leyyo run, 2002 to 2003 on NestJS) and a 95th percentile of 2005 ms on both. The status differs: 504 on Leyyo, 500 on NestJS.
- With two retries the hand-written rxjs retry is 7 ms shorter at the median than Leyyo: 6302 ms (6301 to 6307) against 6309 ms (6308 to 6313), the ranges 1 ms apart, a difference of 0.1 % of the wait. The 95th percentile (6521 ms and 6515 ms) and the longest wait (6595 ms and 6593 ms) are equal, the ranges overlapping; in the run of 2026-12-06 the medians were too (6316 ms and 6314 ms). axios-retry takes 6666 ms, about 360 ms longer: its waits are 200 ms and 400 ms plus up to 20 %, not a random time up to them (see the last table).
- With the breaker half of the callers have their answer in 1 ms on both sides (the median). The slower callers differ: the 95th percentile is 2039 ms on Leyyo and 6691 ms with opossum, the longest wait 4438 ms and 6723 ms. Every Leyyo call is a 503, also the calls that waited a time limit first (finding 5); with opossum 230 calls went through their three tries and got a 500, and 570 were refused with a 503.

### What piles up

| Protection                             | Row                           | Most calls waiting in the shop | Most requests held at the warehouse | Requests at the warehouse per call | Canceled by the shop | Answered by the warehouse after the hang | Still held when the last caller had its answer |
| -------------------------------------- | ----------------------------- | ------------------------------ | ----------------------------------- | ---------------------------------- | -------------------- | ---------------------------------------- | ---------------------------------------------- |
| no time limit written                  | Leyyo                         | 1                              | 0                                   | 0                                  | 0                    | 0                                        | 0                                              |
| no time limit written                  | Nest                          | 601                            | 600                                 | 1                                  | 0                    | 800                                      | 0                                              |
| time limit                             | Leyyo                         | 41                             | 40 (40 to 41)                       | 1                                  | 800                  | 0                                        | 0                                              |
| time limit                             | Nest                          | 41                             | 41                                  | 1                                  | 800                  | 0                                        | 0                                              |
| time limit, 2 retries                  | Leyyo                         | 130 (130 to 131)               | 125 (125 to 126)                    | 3                                  | 2400                 | 0                                        | 0                                              |
| time limit, 2 retries                  | Nest, rxjs by hand            | 130 (129 to 130)               | 125 (124 to 125)                    | 3                                  | 2400                 | 0                                        | 0                                              |
| time limit, 2 retries                  | Nest, axios-retry             | 135                            | 122                                 | 3                                  | 2400                 | 0                                        | 0                                              |
| time limit, 2 retries, circuit breaker | Leyyo                         | 45                             | 42 (41 to 43)                       | 0.07                               | 53 (52 to 54)        | 0                                        | 0                                              |
| time limit, 2 retries, circuit breaker | Nest, axios-retry and opossum | 135                            | 122 (121 to 122)                    | 0.86 (0.86 to 0.87)                | 690 (690 to 693)     | 0                                        | 0                                              |

- Without a time limit NestJS holds 600 requests at the warehouse and 601 callers in the shop: 20 a second for the 30 s of the hang. All 800 were answered by the warehouse after the hang, none canceled. The Leyyo row sent nothing.
- With a time limit the pile is equal: 41 callers waiting on both sides, 40 (40 to 41) requests held on Leyyo and 41 on NestJS, all 800 canceled by the shop.
- With retries the pile is equal between Leyyo and the rxjs retry (130 waiting, 125 held, 2400 requests, all canceled); axios-retry has 135 waiting, as its calls take longer, and 122 held.
- With the breaker Leyyo sent 53 requests for 800 calls (0.07 a call) and its pile stopped at 45 waiting and 42 held, the size of the pile of the time limit row. opossum sent 690 requests (0.86 a call) and its pile reached 135 waiting and 122 held, the same as the axios-retry row without a breaker: it opened after the pile was full (see "Failing fast and coming back").
- No row left a request held at the warehouse once the last caller had its answer.

### Memory and log of the shop

| Protection                             | Row                           | RSS before the load (MiB) | Highest RSS (MiB)      | RSS after the recovery (MiB) | Log written per call (bytes) |
| -------------------------------------- | ----------------------------- | ------------------------- | ---------------------- | ---------------------------- | ---------------------------- |
| no time limit written                  | Leyyo                         | 111.6 (109.5 to 113.5)    | 170.9 (170.4 to 180.2) | 174.6 (171.5 to 180.9)       | 2529                         |
| no time limit written                  | Nest                          | 128.6 (127.1 to 131.7)    | 201.2 (198.7 to 201.4) | 201.2 (198.7 to 201.4)       | 0                            |
| time limit                             | Leyyo                         | 150.6 (146.9 to 150.7)    | 234.2 (224.2 to 239.3) | 234.7 (224.5 to 239.8)       | 1010                         |
| time limit                             | Nest                          | 130.2 (128.8 to 131.6)    | 186.8 (185.6 to 190.9) | 186.8 (185.6 to 190.9)       | 17716 (17716 to 17717)       |
| time limit, 2 retries                  | Leyyo                         | 148 (143.9 to 148.4)      | 275.4 (274 to 278.5)   | 275.4 (274 to 278.5)         | 1002                         |
| time limit, 2 retries                  | Nest, rxjs by hand            | 127.5 (127.4 to 131.2)    | 252.9 (249.7 to 255.4) | 252.9 (249.7 to 255.4)       | 18944 (18943 to 18947)       |
| time limit, 2 retries                  | Nest, axios-retry             | 128.4 (127.5 to 133.5)    | 251.1 (250 to 257.2)   | 251.1 (250 to 257.2)         | 19776 (19773 to 19777)       |
| time limit, 2 retries, circuit breaker | Leyyo                         | 148.5 (147.2 to 151.2)    | 206.5 (204.8 to 206.9) | 206.5 (204.9 to 208.9)       | 2093 (2092 to 2093)          |
| time limit, 2 retries, circuit breaker | Nest, axios-retry and opossum | 128.5 (126.3 to 132)      | 187.1 (185.4 to 187.5) | 187.1 (185.4 to 187.5)       | 5567 (5564 to 5588)          |

- Before the load the NestJS process is the smaller one in every row that sends a call: 127.5 to 130.2 MiB against 148 to 150.6 MiB on Leyyo, about 20 MiB less (19.6 to 20.5), the ranges apart. The Leyyo row without a time limit starts at 111.6 MiB, 17 MiB below the NestJS row (128.6 MiB): its warm-up calls were refused too, so it had sent nothing. A Leyyo process that has sent its 30 warm-up calls is thus 36 to 39 MiB larger than one that has sent none; the NestJS process is the same size in both (128.6 MiB and 127.5 to 130.2 MiB). What that memory is was not measured.
- Highest RSS: NestJS is lower in the three protections that have a time limit, the ranges apart in each: 186.8 MiB against 234.2 MiB with a time limit alone (47.4 MiB less), 252.9 MiB (rxjs) and 251.1 MiB (axios-retry) against 275.4 MiB with retries (22.5 and 24.3 MiB less), 187.1 MiB against 206.5 MiB with the breaker (19.4 MiB less, while it held 122 requests against 42). With retries and with the breaker that is about the difference the two processes had before the load; with a time limit alone the Leyyo process grew 27 MiB more (83.6 MiB against 56.6 MiB, from the medians). Without a time limit Leyyo is lower, 170.9 MiB against 201.2 MiB (30.3 MiB less, the ranges apart): it sent nothing, and NestJS held up to 600 requests.
- After the recovery the order is that of the highest RSS, the ranges apart in every row: NestJS is lower with a time limit (186.8 MiB against 234.7 MiB), with retries (252.9 MiB and 251.1 MiB against 275.4 MiB) and with the breaker (187.1 MiB against 206.5 MiB); Leyyo is lower without a time limit (174.6 MiB against 201.2 MiB). No process gave memory back within the run: in every run of every row the RSS after the recovery is the highest RSS of the load, or up to 4.2 MiB above it. The highest value of any run is 278.5 MiB (a Leyyo run with retries, 1.88 times its start).
- The ranges of the highest RSS are 2.1 to 9.8 MiB wide, but for the Leyyo row with a time limit: 15.1 MiB (224.2 to 239.3).
- Against the run of 2026-12-06 (`results/hung-downstream-2026-12-06.json`, recorded as run alone). Repeated: the RSS before the load (every row within 6 MiB of its earlier median; Leyyo 18 to 21 MiB above NestJS then, about 20 MiB now), and the order at the highest RSS with a time limit, with the breaker and without a time limit. Not repeated: every highest RSS is higher now, by 4 to 13 MiB on NestJS and by 4 to 38 MiB on Leyyo (198.6 MiB then and 234.2 MiB now with a time limit, 237.4 MiB and 275.4 MiB with retries); with retries the three rows were equal then (237.4, 242.2 and 238.5 MiB, the ranges overlapping) and Leyyo is 22.5 to 24.3 MiB higher now; the difference with a time limit was 23.5 MiB then and is 47.4 MiB now; and then some runs gave memory back after the recovery (down to 149 MiB), where none does now. The earlier run had one Leyyo run of three far above the other two (225.5 MiB with a time limit, 292.9 MiB with retries); now the three runs lie together, around or above that value with a time limit (224.2 to 239.3 MiB) and between the two with retries (274 to 278.5 MiB). Two measurements of three runs each, one of them on a loaded machine, do not say which is the usual value.
- Log per call: with a time limit Leyyo writes 1010 bytes and NestJS 17716, the whole `AxiosError`; over the 800 calls of a run that is 0.8 MB against 14.2 MB. With retries 1002 bytes against 18944 (rxjs) and 19776 (axios-retry): the tries add no line on either side (finding 1). Without a time limit NestJS writes nothing and Leyyo 2529 bytes for every refused call. With the breaker Leyyo writes 2093 bytes for every call, all of them refused (finding 3); opossum 5567 bytes a call on average, which is the `AxiosError` of the 230 calls that ran out of time and nothing for the 570 refused ones.

#### Again on `@leyyo/core` 2.0.233 and `@leyyo/http` 2.0.55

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
  a warehouse that answers and log about 1 KB each, so the error lines are not the cause; what
  Found by the Leyyo side the same day: the shop of Leyyo calls the warehouse with
  `FetchProvider`, Node's `fetch`, which is undici; once the calls warm it up, V8 compiles
  undici's HTTP parser (llhttp, WebAssembly) with its optimizing tier and keeps that code. The
  NestJS shop calls through axios on `node:http` and never loads it. Checked here on Node.js
  24.22.1, a bare process and a local server that answers, 30 calls, three runs: `fetch` +55 to
  +58 MiB of RSS (+4.5 MiB of heap), the same with `node --liftoff-only` (no optimizing tier for
  WebAssembly) +23 MiB, `node:http` +6 MiB. So the gap is the HTTP stack the sample picked, not
  Leyyo's client: any process that uses `fetch` pays it, a NestJS service with `fetch` too. The
  rows "Leyyo on axios" below run the same shop on `node:http`.

#### Leyyo on axios (`node:http`), the HTTP stack of the NestJS shop

`leyyo/src/axios.main.ts` is `main.ts` with `AxiosProvider` of `@leyyo/http-axios` 2.0.30 in place
of `FetchProvider`: the same routes, clients and options, the requests sent through axios on
`node:http` (measured on axios 1.20.0, pinned by that version; since 2.0.31 the package pins 1.22.0, the
version of the NestJS shop, not measured again). nvl-t991 asserts
its time limit as nvl-t904 does on fetch. The run of 2026-12-14 12:07–12:38 (load 2.9 to 2.7,
`results/hung-downstream-2026-12-14-axios.json`) measured every row, the fetch rows and NestJS
again beside the three new ones; RSS in MiB, the medians, the range in brackets:

| Protection                              | Leyyo on fetch | Leyyo on axios           | NestJS                            |
| --------------------------------------- | -------------- | ------------------------ | --------------------------------- |
| before the load, after the warm-up      | 137.2 to 138.5 | 106 to 108               | 123.3 to 130.7                    |
| highest: time limit                     | 204.1          | **172** (171.6 to 174.9) | 182.2                             |
| highest: time limit, 2 retries          | 269            | **253** (250 to 256.5)   | 254.2 (rxjs), 255.4 (axios-retry) |
| highest: time limit, 2 retries, breaker | 171.5          | **145** (145 to 149.7)   | 182.2 (axios-retry and opossum)   |

- On the same HTTP stack Leyyo is lower in every row: 10.2 MiB with a time limit, 1.2 and 2.4 MiB
  with retries (the ranges overlap: equal), 37.2 MiB with the breaker. Before the load it is
  15 to 23 MiB below NestJS.
- The 30 warm-up calls cost Leyyo about 2 MiB on axios (106 to 108 MiB against 103.6 to 105.4
  MiB for the row that sent nothing), against about 33 MiB on fetch.
- What the callers get, the requests piling up at the warehouse, the first refusal of the breaker,
  the recovery and the waits between the tries are those of the fetch rows, within their ranges.
- So for a service that calls others, Leyyo's default provider (`fetch`) costs it 30 to 40 MiB of
  RSS, which a NestJS service on `@nestjs/axios` does not pay.

### Failing fast and coming back

| Protection                             | Row                           | First call refused without being sent (ms after the load began) | First 200 after the warehouse answers again (ms) | Time until the last caller had its answer after the load ended (ms) |
| -------------------------------------- | ----------------------------- | --------------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------- |
| no time limit written                  | Leyyo                         | 2 (0 to 2)                                                      | no 200                                           | 2 (1 to 2)                                                          |
| no time limit written                  | Nest                          | none                                                            | 1                                                | 30003 (30001 to 30003)                                              |
| time limit                             | Leyyo                         | none                                                            | 2 (1 to 4)                                       | 2002 (2002 to 2004)                                                 |
| time limit                             | Nest                          | none                                                            | 2 (1 to 3)                                       | 2003 (2003 to 2004)                                                 |
| time limit, 2 retries                  | Leyyo                         | none                                                            | 3 (2 to 4)                                       | 6423 (6370 to 6502)                                                 |
| time limit, 2 retries                  | Nest, rxjs by hand            | none                                                            | 2 (1 to 2)                                       | 6389 (6379 to 6407)                                                 |
| time limit, 2 retries                  | Nest, axios-retry             | none                                                            | 2 (1 to 3)                                       | 6663 (6630 to 6706)                                                 |
| time limit, 2 retries, circuit breaker | Leyyo                         | 2202 (2202 to 2250)                                             | 8355 (8324 to 8578)                              | 1                                                                   |
| time limit, 2 retries, circuit breaker | Nest, axios-retry and opossum | 11400 (11400 to 11451)                                          | 10064 (9824 to 10093)                            | 4803 (4764 to 4809)                                                 |

- Leyyo's circuit refused its first call 2202 ms (2202 to 2250) after the load began, one time limit and a few failed tries later; opossum's 11400 ms after it began, 9.2 s later. What each breaker counts is in "What the numbers do not say".
- Without a breaker every row answers 200 at the first call after the warehouse answers again (1 to 4 ms, the ranges overlapping). With a breaker the first 200 waits for the open time to pass: 8355 ms on Leyyo, 10064 ms with opossum. That time depends on when the circuit last opened before the warehouse came back, not only on the breaker.
- After the load ended the last caller waited as long as one call takes: 2002 ms and 2003 ms with a time limit (equal), 6423 ms (6370 to 6502) on Leyyo and 6389 ms (6379 to 6407) with rxjs for the retries (equal, the ranges overlap), 6663 ms with axios-retry. With the breaker Leyyo had no caller waiting when the load ended (1 ms); the last caller of the opossum row had its answer 4803 ms after it.

### The waits between the tries (jitter)

| Protection                             | Row                           | Wait before the second try (ms) | Wait before the third try (ms) |
| -------------------------------------- | ----------------------------- | ------------------------------- | ------------------------------ |
| time limit, 2 retries                  | Leyyo                         | 0 to 204, median 98             | 1 to 404, median 204           |
| time limit, 2 retries                  | Nest, rxjs by hand            | 1 to 204, median 102            | 0 to 404, median 200           |
| time limit, 2 retries                  | Nest, axios-retry             | 200 to 246, median 221          | 400 to 488, median 443         |
| time limit, 2 retries, circuit breaker | Leyyo                         | 18 to 84, median 73             | no such try                    |
| time limit, 2 retries, circuit breaker | Nest, axios-retry and opossum | 200 to 252, median 223          | 401 to 482, median 442         |

- Leyyo's default and the jitter line written by hand for rxjs give the same waits: anything from 0 to the delay (200 ms, then 400 ms), with the median at half of it (98 and 204 ms, 102 and 200 ms).
- `exponentialDelay` of axios-retry waits the delay plus up to 20 %: 200 to 246 ms and 400 to 488 ms. Its callers are spread over about 50 and 90 ms, those of full jitter over 200 and 400 ms; it waits about 120 and 240 ms longer at the median.
- The waits are read from the arrivals at the warehouse, so they hold the lateness of the timers too: a few values lie above the nominal top (204 for 200, 404 for 400, 246 and 252 for 240, 488 for 480).
- In the Leyyo breaker row two or three calls a run had a second try before the circuit opened (18 to 84 ms after the time limit over the three runs), and no call had a third: the range is that of eight waits, not of the jitter.

### What the numbers do not say

- One machine, loopback, three processes on it: the times are those of timers, not of a network.
  The load generator and the warehouse share the CPU with the shop, and in the run of 2026-12-10
  with other programs (a load average of about 10 to 11 on 16 cores).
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
  186 in 12 on Leyyo; the client is 48 lines against 42.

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
- **Equal, measured: a time limit.** The callers wait 2002 ms on both sides, 41 callers wait on both sides and 40 or 41 requests are held, all 800 requests are canceled, and the last caller has its answer 2002 ms and 2003 ms after the load ended.
- **Equal but for 7 ms at the median, measured: the hand-written rxjs retry and Leyyo's option.** 6302 ms and 6309 ms at the median, rxjs the shorter one, the ranges 1 ms apart (0.1 % of the wait); the 95th percentile and the longest wait overlap, 130 callers wait and 125 requests are held on both, 2400 requests are all canceled, and the waits between the tries are the same (0 to about 200 ms, then 0 to about 400 ms). The highest RSS is not equal in this run; see the memory below.
- **Equal, measured: coming back without a breaker.** Every row answers 200 at the first call after the warehouse answers again, 1 to 4 ms.
- **Ahead, measured: the memory of the process in every row that has a time limit.** Before the load NestJS has 127.5 to 130.2 MiB against 148 to 150.6 MiB on Leyyo. Its highest RSS is lower with a time limit (186.8 MiB against 234.2 MiB), with retries (252.9 MiB and 251.1 MiB against 275.4 MiB) and with the breaker (187.1 MiB against 206.5 MiB), and its RSS after the recovery is lower in the same three (186.8 MiB against 234.7 MiB, 252.9 MiB and 251.1 MiB against 275.4 MiB, 187.1 MiB against 206.5 MiB); the ranges do not overlap in any of them. Without a time limit Leyyo is the lower one (170.9 MiB against 201.2 MiB at the highest), having sent nothing. In the run of 2026-12-06 the rows with retries were equal.
- **Ahead, measured: the log of a refused call.** The 570 calls opossum refused wrote nothing; each of the 800 calls Leyyo's open circuit refused wrote 2093 bytes (an `error` line with the stack, before `@leyyo/server` of 2026-12-24; now one `warn` line without a stack, not timed again). Over the whole run the Leyyo row still wrote less (2093 bytes a call against 5567), because the 230 NestJS calls that ran out of time wrote their `AxiosError`.
- **Different, measured: no time limit written.** All 800 NestJS callers got their 200, each after 30 s, with 600 requests held at the warehouse and no log line; all 800 Leyyo callers got a 500 in 2 ms and 2529 bytes of log each.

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
- **The other providers** of `@leyyo/http` (axios, undici, got, ky, superagent); only
  `@leyyo/http-fetch` ran.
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
