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

Neighbours, not measured again here: `workspaces/sdk` has what a timeout is in the `catch` of
the caller (`HttpClientTimeoutError`, `AxiosError` `ECONNABORTED`, nvl-t369) and left retries and
the circuit breaker open; `workspaces/abort` has the caller that leaves, `@Timeout` on the
handler and the caller's `Request-Timeout` (nvl-t542 to nvl-t561); `workspaces/trace` has the
504 named `leyyo.core.GatewayTimeoutError`.

## The rows

Every row is a route of the shop that asks the warehouse through a client with one more
protection than the row before it.

| Protection          | Leyyo: an option of `HttpClient` (`@leyyo/http`)                            | Nest as documented: `HttpService` (`@nestjs/axios`)                                                | Nest, community                                                          |
| ------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| no time limit       | nothing written                                                             | nothing written                                                                                    |                                                                          |
| a time limit        | `timeoutMs`                                                                 | `{ timeout }` of axios, on the module or the request                                               |                                                                          |
| retries with jitter | `retry: { times: 2, delayMs }`                                              | none in NestJS; `retry({ count, delay })` of rxjs with the jitter and the choice of errors by hand | axios-retry: `axiosRetry(httpService.axiosRef, ...)`, `exponentialDelay` |
| a circuit breaker   | `circuit: { failureRate, windowSize, minimumCalls, halfOpenCalls, openMs }` | none in NestJS and none in its documentation                                                       | opossum around the call, its open error mapped to a 503 by hand          |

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

| Case                           | Leyyo                                                                                                                                                                      | Nest                                                                                                                                                                                  |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| no time limit written          | nothing is sent: 500 at once, the developer error `leyyo.http.client.missing-timeout` in the log, "Give a timeoutMs to the request, the client or the provider" (nvl-t903) | axios has no default timeout: 20 calls are 20 requests held at the warehouse, none canceled, each answered 200 after the whole hang; no log line (nvl-t912)                           |
| a time limit, the answer       | 504 `{"name":"leyyo.core.GatewayTimeoutError","message":"Gateway timeout","params":{},"status":504,...}` (nvl-t904)                                                        | `{"statusCode":500,"message":"Internal server error"}`: an `AxiosError` is no `HttpException` (nvl-t913)                                                                              |
| a time limit, at the warehouse | the request is canceled, nothing stays open (nvl-t904)                                                                                                                     | the request is canceled, nothing stays open (nvl-t913)                                                                                                                                |
| a time limit, the log          | one `error` line, `handler failed`, `leyyo.http.HttpClientTimeoutError`: `GET .../stock/bike did not answer within 400 ms`, with its stack (nvl-t904)                      | `ERROR [ExceptionsHandler] <ref *1> AxiosError: timeout of 400ms exceeded` followed by the whole axios error: more than 300 lines for one call (nvl-t913), about 540 in the runs here |

A missing time limit shows on the Leyyo side at the first call of the client, not when the
application starts: the process starts and every call of that client is a 500 (nvl-t903). A
timeout may come from the request, the client, the provider or `HTTP_CLIENT_TIMEOUT_MS`.

### Retries

| Case                                   | Leyyo                                                                                                                                                                 | Nest, rxjs by hand                                                                     | Nest, axios-retry                                                                                                                                                           |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a `GET` to the hung warehouse          | three requests, each canceled at its own time limit, then 504 (nvl-t905)                                                                                              | three requests, each canceled, then 500 (nvl-t914)                                     | as its README sets it up (`retries`, `exponentialDelay`): **one** request, a timeout is not tried again; told to (`retryCondition`, `shouldResetTimeout`), three (nvl-t916) |
| a `POST` through the same retry        | sent once: the client's retry covers `GET`, `HEAD`, `PUT`, `DELETE`, `OPTIONS` (nvl-t906)                                                                             | sent three times: the operator does not know the method, nothing refuses it (nvl-t914) | sent once: its default condition tries only idempotent methods, and the condition written for timeouts here names them (nvl-t916)                                           |
| a retry asked for a `POST`             | refused before anything is sent: 500, developer error `leyyo.http.client.unsafe-retry`, "A retry of a POST may change something twice; name it in methods" (nvl-t906) | no such check                                                                          | no such check: a `retryCondition` that says yes to a timeout of a `POST` sends it again (not run)                                                                           |
| the waits between the tries            | differ from call to call; no try comes before the time limit of the one before it (nvl-t907); the range is in the measurement                                         | the jitter is the line the developer writes; the range is in the measurement           | `exponentialDelay`: its own jitter of up to 20 %; the range is in the measurement                                                                                           |
| the log of a call that was tried again | one line for the call, none per try (nvl-t905)                                                                                                                        | one `ERROR` record for the call, none per try                                          | one `ERROR` record for the call, none per try                                                                                                                               |

Two defaults of axios-retry matter for a service that hangs, both read in its code and seen in
nvl-t916: its `retryCondition` leaves out `ECONNABORTED`, the code of an axios timeout, and
`shouldResetTimeout` is `false`, so the tries share one time limit.

### Circuit breaker

| Case                                                    | Leyyo                                                                                                                                                                                                                                                                                                 | Nest, opossum around the axios-retry call                                                                                                                                                                               |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| what opens it                                           | the fourth failed **try** (`minimumCalls: 4`): one call of three tries and the first try of the next, four requests at the warehouse (nvl-t908)                                                                                                                                                       | four failed **calls** (`volumeThreshold: 4`): each with its three tries inside the breaker, twelve requests at the warehouse (nvl-t918)                                                                                 |
| a call while it is open                                 | 503 `{"name":"leyyo.core.ServiceUnavailableError","message":"Service unavailable","params":{},"status":503,...}`, nothing sent; 40 calls at once the same (nvl-t908)                                                                                                                                  | 503 `{"message":"The warehouse is not available","error":"Service Unavailable","statusCode":503}` with the mapping by hand; without it `{"statusCode":500,"message":"Internal server error"}`; nothing sent (nvl-t918)  |
| the retry and the open circuit                          | an open circuit is not tried again: the call whose first try opened it is answered 503 without a second request (nvl-t908)                                                                                                                                                                            | the retry is inside the breaker                                                                                                                                                                                         |
| the log                                                 | one `warn` line when it opens, `circuit opened`, `{"circuit":"warehouse","openMs":3000}`; an `error` line `handler failed`, `leyyo.util.circuit.CircuitOpenError`: `the circuit warehouse is open; try again in N ms`, for every refused call (nvl-t908); one `info` line `circuit closed` (nvl-t909) | nothing when it opens or closes (opossum emits events; a listener would log them); `ERROR [ExceptionsHandler] Error: Breaker is open` for a refused call without the mapping, nothing with it (nvl-t918)                |
| after the open time, the warehouse still hanging        | two trial calls go out (`halfOpenCalls: 2`), 40 calls at once are two requests at the warehouse, and it opens again (nvl-t909)                                                                                                                                                                        | one trial call (opossum's half-open state has one); not run with the warehouse hanging                                                                                                                                  |
| after the open time, the warehouse answering            | the trial calls close it: 200 (nvl-t909)                                                                                                                                                                                                                                                              | the trial call closes it: 200 (nvl-t918)                                                                                                                                                                                |
| a breaker with its own time limit, the call without one | no such form: the time limit is the client's                                                                                                                                                                                                                                                          | opossum's `timeout` answers at the limit and does not cancel the call: the request stays open at the warehouse until it answers, for nobody (nvl-t917); canceling takes its `abortController` option passed on to axios |

### Requests piling up

40 calls at once, the warehouse hanging (the suite's burst; the steady load is in the measurement):

| Protection          | Leyyo                                                                                                            | Nest                                                                                                                                  |
| ------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| no time limit       | none: refused (nvl-t903)                                                                                         | every call holds a request for the whole hang (nvl-t912, with 20 calls)                                                               |
| a time limit        | 40 requests, all canceled at the limit, none open afterwards (nvl-t910)                                          | the same, measured with one call (nvl-t913)                                                                                           |
| retries             | 120 requests, all canceled (nvl-t910)                                                                            | rxjs by hand: 120 requests, and the next 40 calls another 120 (nvl-t915)                                                              |
| the circuit breaker | at most 40 requests: the first tries that were out before it opened, no retry; the next 40 calls none (nvl-t910) | opossum on a fresh process: 120 requests, every call's three tries were out before one call failed; the next 40 calls none (nvl-t918) |
| afterwards          | no request held, the process answers, its memory under three times the start (nvl-t911)                          | the same (nvl-t915, nvl-t918)                                                                                                         |

Neither breaker stops what is already on its way: a breaker counts outcomes, and with a service
that hangs the first outcome comes one time limit after the first call.

## What is checked for the developer, and what silently breaks when it is forgotten

| Forgotten                                 | Leyyo                                                                                                | Nest                                                                                                                                                                            |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the time limit                            | checked: every call of the client fails with a developer error that says where to give it (nvl-t903) | silent: every call waits as long as the warehouse does, and every waiting caller holds a request there (nvl-t912)                                                               |
| the status of a call that ran out of time | nothing to write: 504 with a name (nvl-t904)                                                         | a plain 500 until an exception filter or a `catchError` maps the `AxiosError` (nvl-t913)                                                                                        |
| which errors a retry may repeat           | nothing to write: unreachable, no answer in time, 502, 503, 504                                      | rxjs: `retry` repeats every error, a 404 too, until the developer filters (the filter is 4 of the 20 lines here); axios-retry: timeouts are left out until asked for (nvl-t916) |
| that a `POST` must not be repeated        | checked: the client's retry skips it, a request's own retry of it is refused (nvl-t906)              | rxjs: silent, three reservations (nvl-t914); axios-retry: skipped by its default condition (nvl-t916)                                                                           |
| the jitter                                | nothing to write: full jitter by default (nvl-t907)                                                  | rxjs: silent, every caller that failed together tries again together; axios-retry: `exponentialDelay` has it, its default `retryDelay` is no delay                              |
| a time limit per try                      | nothing to write: each try has its own                                                               | rxjs: each subscription is a new request with its own; axios-retry: one limit shared by the tries until `shouldResetTimeout`                                                    |
| the breaker's open error as a 503         | nothing to write (nvl-t908)                                                                          | a plain 500 with an `ERROR` record (nvl-t918)                                                                                                                                   |
| canceling the call the breaker gave up on | no such form                                                                                         | silent: the request stays open at the warehouse (nvl-t917)                                                                                                                      |

## Code

Lines without blanks and comments.

| What                                               | Leyyo                                             | Nest as documented                                                                                     | Nest, community                                                                                               |
| -------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| a time limit                                       | 1 line, `timeoutMs` on the client                 | 1 option, `{ timeout }` on the request or the module                                                   | the same                                                                                                      |
| retries of what is safe to repeat, with jitter     | 1 line, `retry: { times: 2, delayMs }`            | 20 lines (`retried()` of `warehouse.client.ts`, 18, and its two constants), and the call wrapped in it | 10 lines: `axiosRetry(...)`, `SAFE_METHODS`, `RETRY_DEFAULT`, `RETRY_TIMEOUTS`, and the option on the request |
| a circuit breaker                                  | 7 lines, `circuit: { ... }` (1 with its defaults) | not in NestJS                                                                                          | 9 lines for the breaker and its options, 10 for the method that maps its open error to a 503                  |
| the client of the warehouse (all rows)             | `warehouse.client.ts`, 42 lines                   | `warehouse.client.ts`, 57 lines (no breaker)                                                           | `community-warehouse.client.ts`, 80 lines                                                                     |
| the application (all files of `src/` of the entry) | 13 files, 199 lines                               | 9 files, 126 lines                                                                                     | 9 files, 159 lines                                                                                            |

The Leyyo application is the longer one as a whole: its config classes, DTOs and setup services
are files of their own.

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

Run alone on 2026-12-06: Node.js 24.22.1, darwin 24.2.0 arm64, Apple M3 Max (16 cores, 64 GB); the package versions are those of "Tested" above. The warehouse holds a request 30 s; 20 calls a second for 40 s (800 calls a run); time limit 2000 ms a try; retry delay 200 ms; circuit open 10 s; 3 runs a row. A cell is the median of the runs, with the lowest and highest in brackets when they differ. Every run: `results/hung-downstream-2026-12-06.json`.

### What the callers of the shop get

| Protection                             | Row                           | Answers by status                            | Median wait (ms)       | 95th percentile (ms)   | Longest (ms)           |
| -------------------------------------- | ----------------------------- | -------------------------------------------- | ---------------------- | ---------------------- | ---------------------- |
| no time limit written                  | Leyyo                         | 500: 800                                     | 2 (2 to 3)             | 5 (5 to 7)             | 13 (11 to 15)          |
| no time limit written                  | Nest                          | 200: 800                                     | 30003 (30003 to 30005) | 30007 (30005 to 30008) | 30023 (30019 to 30023) |
| time limit                             | Leyyo                         | 504: 800                                     | 2004 (2002 to 2004)    | 2009 (2006 to 2009)    | 2017 (2014 to 2036)    |
| time limit                             | Nest                          | 500: 800                                     | 2002 (2002 to 2004)    | 2006 (2003 to 2009)    | 2020 (2005 to 2033)    |
| time limit, 2 retries                  | Leyyo                         | 504: 800                                     | 6314 (6305 to 6319)    | 6521 (6512 to 6539)    | 6599 (6595 to 6606)    |
| time limit, 2 retries                  | Nest, rxjs by hand            | 500: 800                                     | 6316 (6314 to 6323)    | 6515 (6512 to 6526)    | 6598 (6591 to 6603)    |
| time limit, 2 retries                  | Nest, axios-retry             | 500: 800                                     | 6666 (6665 to 6669)    | 6709 (6705 to 6711)    | 6725 (6725 to 6736)    |
| time limit, 2 retries, circuit breaker | Leyyo                         | 503: 800                                     | 2 (1 to 3)             | 2054 (2040 to 2057)    | 4450 (4236 to 4473)    |
| time limit, 2 retries, circuit breaker | Nest, axios-retry and opossum | 500: 230 (230 to 231), 503: 570 (569 to 570) | 2                      | 6692 (6692 to 6695)    | 6722 (6718 to 6728)    |

- Without a time limit the two sides do opposite things: Leyyo answers all 800 calls with a 500 in 2 ms and sends nothing; NestJS answers all 800 with a 200, each after the whole hang of 30 s.
- With a time limit the wait is equal: a median of 2004 ms on Leyyo and 2002 ms on NestJS, the ranges overlapping (2002 to 2004 on both). The status differs: 504 on Leyyo, 500 on NestJS.
- With two retries Leyyo and the hand-written rxjs retry are equal: 6314 ms (6305 to 6319) and 6316 ms (6314 to 6323). axios-retry takes 6666 ms, about 350 ms longer: its waits are 200 ms and 400 ms plus up to 20 %, not a random time up to them (see the last table).
- With the breaker half of the callers have their answer in 2 ms on both sides (the median). The slower callers differ: the 95th percentile is 2054 ms on Leyyo and 6692 ms with opossum, the longest wait 4450 ms and 6722 ms. Every Leyyo call is a 503, also the calls that waited a time limit first (finding 5); with opossum 230 calls went through their three tries and got a 500, and 570 were refused with a 503.

### What piles up

| Protection                             | Row                           | Most calls waiting in the shop | Most requests held at the warehouse | Requests at the warehouse per call | Canceled by the shop | Answered by the warehouse after the hang | Still held when the last caller had its answer |
| -------------------------------------- | ----------------------------- | ------------------------------ | ----------------------------------- | ---------------------------------- | -------------------- | ---------------------------------------- | ---------------------------------------------- |
| no time limit written                  | Leyyo                         | 1                              | 0                                   | 0                                  | 0                    | 0                                        | 0                                              |
| no time limit written                  | Nest                          | 601                            | 600                                 | 1                                  | 0                    | 800                                      | 0                                              |
| time limit                             | Leyyo                         | 41                             | 41                                  | 1                                  | 800                  | 0                                        | 0                                              |
| time limit                             | Nest                          | 41                             | 41 (40 to 41)                       | 1                                  | 800                  | 0                                        | 0                                              |
| time limit, 2 retries                  | Leyyo                         | 130                            | 125 (124 to 125)                    | 3                                  | 2400                 | 0                                        | 0                                              |
| time limit, 2 retries                  | Nest, rxjs by hand            | 130 (130 to 131)               | 125 (125 to 126)                    | 3                                  | 2400                 | 0                                        | 0                                              |
| time limit, 2 retries                  | Nest, axios-retry             | 135                            | 123 (122 to 123)                    | 3                                  | 2400                 | 0                                        | 0                                              |
| time limit, 2 retries, circuit breaker | Leyyo                         | 45 (45 to 46)                  | 42 (41 to 42)                       | 0.07                               | 53 (53 to 54)        | 0                                        | 0                                              |
| time limit, 2 retries, circuit breaker | Nest, axios-retry and opossum | 135                            | 122                                 | 0.86 (0.86 to 0.87)                | 690 (690 to 693)     | 0                                        | 0                                              |

- Without a time limit NestJS holds 600 requests at the warehouse and 601 callers in the shop: 20 a second for the 30 s of the hang. All 800 were answered by the warehouse after the hang, none canceled. The Leyyo row sent nothing.
- With a time limit the pile is equal: 41 callers waiting and 41 requests held on both sides, all 800 canceled by the shop.
- With retries the pile is equal between Leyyo and the rxjs retry (130 waiting, 125 held, 2400 requests, all canceled); axios-retry has 135 waiting, as its calls take longer, and 123 held.
- With the breaker Leyyo sent 53 requests for 800 calls (0.07 a call) and its pile stopped at 45 waiting and 42 held, the size of the pile of the time limit row. opossum sent 690 requests (0.86 a call) and its pile reached 135 waiting and 122 held, the same as the axios-retry row without a breaker: it opened after the pile was full (see "Failing fast and coming back").
- No row left a request held at the warehouse once the last caller had its answer.

### Memory and log of the shop

| Protection                             | Row                           | RSS before the load (MiB) | Highest RSS (MiB)      | RSS after the recovery (MiB) | Log written per call (bytes) |
| -------------------------------------- | ----------------------------- | ------------------------- | ---------------------- | ---------------------------- | ---------------------------- |
| no time limit written                  | Leyyo                         | 112.9 (112.5 to 115.3)    | 165.7 (159.5 to 178.6) | 149.1 (145.2 to 158.2)       | 2529                         |
| no time limit written                  | Nest                          | 127.9 (126.8 to 129)      | 190.3 (183.6 to 194.1) | 177.7 (173.3 to 183.6)       | 0                            |
| time limit                             | Leyyo                         | 144.7 (144.6 to 149.1)    | 198.6 (195.6 to 225.5) | 190.1 (185.3 to 225.9)       | 1010                         |
| time limit                             | Nest                          | 126.6 (126.5 to 127.4)    | 175.1 (173.9 to 184)   | 171.4 (149.3 to 175.1)       | 17715 (17714 to 17718)       |
| time limit, 2 retries                  | Leyyo                         | 147.6 (142.7 to 149.5)    | 237.4 (234.5 to 292.9) | 237.2 (233.8 to 292.9)       | 1002                         |
| time limit, 2 retries                  | Nest, rxjs by hand            | 126.9 (125.5 to 128.3)    | 242.2 (239.8 to 250.9) | 238.5 (229.8 to 239.7)       | 18944 (18938 to 18948)       |
| time limit, 2 retries                  | Nest, axios-retry             | 128.7 (125.8 to 133.4)    | 238.5 (233 to 246.8)   | 237.4 (233 to 238.5)         | 19771 (19770 to 19774)       |
| time limit, 2 retries, circuit breaker | Leyyo                         | 146.7 (144.5 to 150.5)    | 202.2 (195.5 to 205.6) | 167.6 (149 to 202.5)         | 2092 (2091 to 2093)          |
| time limit, 2 retries, circuit breaker | Nest, axios-retry and opossum | 128.5 (128.1 to 130.3)    | 183.4 (180.7 to 184.3) | 172.2 (169.1 to 184.3)       | 5566 (5562 to 5590)          |

- Before the load the NestJS process is the smaller one in every row that sends a call: 126.6 to 128.7 MiB against 144.7 to 147.6 MiB on Leyyo, 18 to 21 MiB less, the ranges apart. (The Leyyo row without a time limit starts at 112.9 MiB: its warm-up calls were refused too, so it had sent nothing.)
- Highest RSS: NestJS is lower with a time limit (175.1 MiB against 198.6 MiB, the ranges apart) and with the breaker (183.4 MiB against 202.2 MiB, the ranges apart, while it held 122 requests against 42). With retries the three rows are equal: 237.4 MiB on Leyyo, 242.2 MiB and 238.5 MiB on NestJS, the ranges overlapping.
- After the recovery: NestJS is lower with a time limit (171.4 MiB against 190.1 MiB, the ranges apart); with retries and with the breaker the ranges overlap. No row is back at its start within the run; the highest value of any run is 292.9 MiB (one Leyyo run with retries, 2.05 times its start).
- The Leyyo ranges are the wider ones: one run of three is 27 MiB (time limit) and 55 MiB (retries) above the other two at the highest RSS, and the RSS after the recovery of the Leyyo breaker row runs from 149 to 202.5 MiB. Three runs do not say what that run did differently.
- Log per call: with a time limit Leyyo writes 1010 bytes and NestJS 17715, the whole `AxiosError`; over the 800 calls of a run that is 0.8 MB against 14.2 MB. With retries 1002 bytes against 18944 (rxjs) and 19771 (axios-retry): the tries add no line on either side (finding 1). Without a time limit NestJS writes nothing and Leyyo 2529 bytes for every refused call. With the breaker Leyyo writes 2092 bytes for every call, all of them refused (finding 3); opossum 5566 bytes a call on average, which is the `AxiosError` of the 230 calls that ran out of time and nothing for the 570 refused ones.

### Failing fast and coming back

| Protection                             | Row                           | First call refused without being sent (ms after the load began) | First 200 after the warehouse answers again (ms) | Time until the last caller had its answer after the load ended (ms) |
| -------------------------------------- | ----------------------------- | --------------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------- |
| no time limit written                  | Leyyo                         | 2                                                               | no 200                                           | 2 (2 to 4)                                                          |
| no time limit written                  | Nest                          | none                                                            | 2 (1 to 3)                                       | 30003 (30003 to 30005)                                              |
| time limit                             | Leyyo                         | none                                                            | 4 (1 to 6)                                       | 2008 (2002 to 2008)                                                 |
| time limit                             | Nest                          | none                                                            | 1 (1 to 4)                                       | 2003 (2002 to 2006)                                                 |
| time limit, 2 retries                  | Leyyo                         | none                                                            | 3 (1 to 3)                                       | 6484 (6418 to 6489)                                                 |
| time limit, 2 retries                  | Nest, rxjs by hand            | none                                                            | 1 (1 to 4)                                       | 6368 (6366 to 6592)                                                 |
| time limit, 2 retries                  | Nest, axios-retry             | none                                                            | 2                                                | 6639 (6618 to 6705)                                                 |
| time limit, 2 retries, circuit breaker | Leyyo                         | 2249 (2201 to 2251)                                             | 8384 (8379 to 8594)                              | 1 (1 to 2)                                                          |
| time limit, 2 retries, circuit breaker | Nest, axios-retry and opossum | 11400 (11400 to 11450)                                          | 10125 (9836 to 10134)                            | 4822 (4791 to 4873)                                                 |

- Leyyo's circuit refused its first call 2249 ms after the load began, one time limit and a few failed tries later; opossum's 11400 ms after it began, 9.2 s later. What each breaker counts is in "What the numbers do not say".
- Without a breaker every row answers 200 at the first call after the warehouse answers again (1 to 4 ms, the ranges overlapping). With a breaker the first 200 waits for the open time to pass: 8384 ms on Leyyo, 10125 ms with opossum. That time depends on when the circuit last opened before the warehouse came back, not only on the breaker.
- After the load ended the last caller waited as long as one call takes: 2008 ms and 2003 ms with a time limit (equal), 6484 ms (6418 to 6489) on Leyyo and 6368 ms (6366 to 6592) with rxjs for the retries (equal, the ranges overlap), 6639 ms with axios-retry. With the breaker Leyyo had no caller waiting when the load ended (1 ms); the last caller of the opossum row had its answer 4822 ms after it.

### The waits between the tries (jitter)

| Protection                             | Row                           | Wait before the second try (ms) | Wait before the third try (ms) |
| -------------------------------------- | ----------------------------- | ------------------------------- | ------------------------------ |
| time limit, 2 retries                  | Leyyo                         | 0 to 207, median 103            | 0 to 402, median 209           |
| time limit, 2 retries                  | Nest, rxjs by hand            | 0 to 206, median 104            | 0 to 426, median 210           |
| time limit, 2 retries                  | Nest, axios-retry             | 199 to 253, median 222          | 397 to 488, median 442         |
| time limit, 2 retries, circuit breaker | Leyyo                         | 39 to 115, median 80            | no such try                    |
| time limit, 2 retries, circuit breaker | Nest, axios-retry and opossum | 199 to 247, median 222          | 401 to 488, median 438         |

- Leyyo's default and the jitter line written by hand for rxjs give the same waits: anything from 0 to the delay (200 ms, then 400 ms), with the median at half of it (103 and 209 ms, 104 and 210 ms).
- `exponentialDelay` of axios-retry waits the delay plus up to 20 %: 199 to 253 ms and 397 to 488 ms. Its callers are spread over about 50 and 90 ms, those of full jitter over 200 and 400 ms; it waits about 120 and 230 ms longer at the median.
- The waits are read from the arrivals at the warehouse, so they hold the lateness of the timers too: a few values lie above the nominal top (207 for 200, 426 for 400, 253 for 240, 488 for 480).
- In the Leyyo breaker row two calls a run had a second try before the circuit opened (39 to 115 ms after the time limit over the three runs), and no call had a third: the range is that of six waits, not of the jitter.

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

## Where NestJS is ahead or equal

- **Equal: a time limit cancels the request at the warehouse** on both sides, and nothing stays
  open (nvl-t904, nvl-t913).
- **Equal: the hand-written rxjs retry sends the same three tries of a `GET`** as Leyyo's
  option (nvl-t905, nvl-t914); it costs 20 lines instead of one, and it repeats a `POST`
  (nvl-t914).
- **Equal: axios-retry does not repeat a `POST`** (nvl-t916), as Leyyo's client does not
  (nvl-t906).
- **Equal: an open breaker sends nothing**, on Leyyo and on opossum (nvl-t908, nvl-t918), and
  both close again once the warehouse answers (nvl-t909, nvl-t918).
- **Equal: both processes stay up and answer** after every burst, with their memory under three
  times the start (nvl-t911, nvl-t915, nvl-t918).
- **Ahead: the application as a whole is shorter** on the NestJS side, 126 lines in 9 files
  against 199 in 13, before the breaker.
- **Ahead: a refused call writes no log line** with opossum and the mapping to a 503 (nvl-t918);
  Leyyo writes an `error` line with a stack for every call an open circuit refuses (nvl-t908).
- **Equal, measured: a time limit.** The callers wait 2004 ms on Leyyo and 2002 ms on NestJS (ranges 2002 to 2004 on both), 41 callers wait and 41 requests are held on both sides, all 800 requests are canceled, and the last caller has its answer 2008 ms and 2003 ms after the load ended.
- **Equal, measured: the hand-written rxjs retry and Leyyo's option.** 6316 ms and 6314 ms at the median (the ranges overlap), 130 callers waiting and 125 requests held on both, 2400 requests all canceled, the same waits between the tries (0 to about 200 ms, then 0 to about 400 ms), and the highest RSS within each other's range (242.2 MiB and 237.4 MiB).
- **Equal, measured: coming back without a breaker.** Every row answers 200 at the first call after the warehouse answers again, 1 to 4 ms.
- **Ahead, measured: the memory of the process.** Before the load NestJS has 126.6 to 128.7 MiB against 144.7 to 147.6 MiB on Leyyo. Its highest RSS is lower with a time limit (175.1 MiB against 198.6 MiB) and with the breaker (183.4 MiB against 202.2 MiB), and its RSS after the recovery is lower with a time limit (171.4 MiB against 190.1 MiB); in these the ranges do not overlap. With retries the highest RSS and the RSS after the recovery are equal, and with the breaker the RSS after the recovery is.
- **Ahead, measured: the log of a refused call.** The 570 calls opossum refused wrote nothing; each of the 800 calls Leyyo's open circuit refused wrote 2092 bytes. Over the whole run the Leyyo row still wrote less (2092 bytes a call against 5566), because the 230 NestJS calls that ran out of time wrote their `AxiosError`.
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
3. **Every call an open circuit refuses is logged at `error` with a stack** (nvl-t908):
   `"level":"error","logger":"QuotesController","message":"handler failed"`,
   `"error":{"name":"leyyo.util.circuit.CircuitOpenError",...}`. While the circuit is open that
   is one error record per caller, for a state the `circuit opened` warning already told once.
4. **A client without a time limit is found at its first call, not at the start** (nvl-t903):
   the application starts, and the developer error `leyyo.http.client.missing-timeout` comes
   with the first request of that client. Documented ("without any, the request is a developer
   error"), and a request may still bring its own `timeoutMs`; a route that is called rarely
   shows it late.
5. **The call whose try opened the circuit is answered 503, not 504** (nvl-t908): its first try
   ran out of time, its retry met the open circuit, and the error of the last try is the answer.
   As documented ("an open circuit is never tried again"); the caller waited one time limit for
   a 503.

## Not measured

- **`@RemoteService` and `@Remote`** of `@leyyo/util-remote`: the README says they take the same
  `timeoutMs`, `retry` and `circuit`; here the options are on `HttpClient`. `workspaces/sdk` runs
  `@Remote` with a time limit.
- **nestjs-resilience** 4.0.1 (a NestJS package with retry, timeout and circuit breaker
  strategies, peer range up to NestJS 12) and **cockatiel**: other community choices; only
  axios-retry and opossum ran.
- **The Fastify adapter**: the calls to the warehouse go through axios on both adapters;
  `workspaces/abort` found no difference between them for outgoing calls (nvl-t561).
- **The other providers** of `@leyyo/http` (axios, undici, got, ky, superagent); only
  `@leyyo/http-fetch` ran.
- **A warehouse that does not accept connections, answers 503 or answers slowly but in time**,
  and `Retry-After` from the warehouse: here it accepts and holds.
- **The metrics** of the retries and of the circuit (`http_client_requests_total` of
  `@leyyo/app-infra`, a Prometheus listener on opossum's events).
- **opossum's half-open state with the warehouse still hanging**, and its `abortController`
  option.
- **A retry of a `POST` with an idempotency key** (`retry: { times: 2, methods: ['POST'] }`); see
  `workspaces/idempotency`.
- The times, the pile under a steady load and the memory: the measurement command; the suite
  asserts counts and statuses only.
