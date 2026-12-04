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

### What the callers of the shop get

RESULTS-PENDING

### What piles up

RESULTS-PENDING

### Memory and log of the shop

RESULTS-PENDING

### Failing fast and coming back

RESULTS-PENDING

### The waits between the tries (jitter)

RESULTS-PENDING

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
- The measured rows where NestJS is ahead or equal: RESULTS-PENDING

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
