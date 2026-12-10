# A soak test: an hour of steady load

Does the memory of the process grow when a service answers the same requests for an hour
(nvl-66)? Both sides run the same small shop API: a list, a read, a validated write, kept in
memory on a shelf that is bounded (200 seeded bikes and the last 300 added ones), so the
application's own data cannot grow. A command sends a steady request mix at a fixed rate to one
application at a time and samples its RSS and its heap from outside every five seconds, with no
forced collection; a suite asserts the short facts that do not depend on the clock.

```sh
npm test -w @leyyo/nest-vs-leyyo-soak                         # nvl-t951 to nvl-t966, about 25 s
node workspaces/soak/commands/measure.cjs --quick             # about 20 s per row: does it work?
node workspaces/soak/commands/measure.cjs                     # the real run: about 3 h 5 min
node workspaces/soak/commands/measure.cjs --rows all          # with the equipped rows: about 5 h 8 min
```

It needs no container. The only token is the test value `Foobar123!!`.

Tested (2026-12-04, macOS): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/core`, `@nestjs/common`,
`@nestjs/platform-express` (Express 5.3.0) and `@nestjs/platform-fastify` (Fastify 5.12.8) 12.6.3,
class-validator 0.15.1, class-transformer 0.5.1, `@nestjs/throttler` 6.8.0,
`@willsoto/nestjs-prometheus` 7.0.0 with `@prometheus-io/client` 0.16.1; `@leyyo/core` 2.0.167,
`@leyyo/server` 2.0.77 on `@leyyo/server-node` 2.0.22, `@leyyo/common-http` 2.0.67,
`@leyyo/security` 2.0.33, `@leyyo/caller-limit` 2.0.22 (on rate-limiter-flexible 11.6.2),
`@leyyo/caller-ip` 2.0.15 (with geoip-lite 2.0.3), `@leyyo/app-infra` 2.0.31
(`@prometheus-io/client` 0.16.1).

## The rows

| Row                                                          | Entry point             | What it is                                                                                                                                                                                              | In the real run |
| ------------------------------------------------------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Leyyo                                                        | `leyyo` `main`          | the shop on `@leyyo/server-node`                                                                                                                                                                        | by default      |
| NestJS, as documented (Express)                              | `nest` `main`           | the shop on the default adapter, with the global `ValidationPipe` of the documentation                                                                                                                  | by default      |
| NestJS on Fastify                                            | `nest` `fastify.main`   | the same module on `FastifyAdapter`, the other adapter of the documentation                                                                                                                             | by default      |
| Leyyo, with the rate limit and the metrics                   | `leyyo` `equipped.main` | plus `pipeline.use(registry.get(RateLimit))` of `@leyyo/caller-limit` (100 calls in 60 s per caller) and `import '@leyyo/app-infra'`                                                                    | `--rows all`    |
| NestJS (Express), with the throttler and the written metrics | `nest` `equipped.main`  | plus `@nestjs/throttler` as the `APP_GUARD` (100 calls in 60 s) and `/metrics` of `@willsoto/nestjs-prometheus` (community) filled by the team's interceptor, the "written" row of `workspaces/metrics` | `--rows all`    |
| NestJS (Express), the address as the metrics label           | `nest` `raw-label.main` | the same interceptor with one word changed, `request.path` for the route template: a mistake, not a way to run NestJS                                                                                   | by name only    |

The plain rows are what each framework is without anything that counts or remembers. The equipped
rows add the two things of a production service that keep something per caller or per route: a
rate limit (a counter per caller) and Prometheus metrics (a label set per route). NestJS has no
metrics of its own (`workspaces/metrics`, nvl-33), so its equipped row is a community package and
73 lines of the team; `workspaces/rate-limit` (nvl-24) measured what the two limits answer.

Both applications are built to `dist/` with `tsc` and started as `node dist/<entry>.js` with
`NODE_ENV=production`, with the logging each framework has by default there: JSON lines on Leyyo,
the console logger on NestJS. Neither writes a line for a request (nvl-t954, nvl-t957, nvl-t960),
so no log grows with the load.

### The API

| Request                     | Leyyo                                                                           | NestJS, on Express and on Fastify |
| --------------------------- | ------------------------------------------------------------------------------- | --------------------------------- |
| `GET /bikes?limit=&offset=` | 200, `{ items, pagination }`                                                    | 200, the same body                |
| `GET /bikes/:bikeId`        | 200; 404 `leyyo.core.NotFoundError` without the bike                            | 200; 404 `NotFoundException`      |
| `POST /bikes`               | 201; 422 `leyyo.core.ValidationError` when a field breaks its rule              | 201; 400 of the `ValidationPipe`  |
| a path no route takes       | 404 `leyyo.http.RouteNotFoundError`                                             | 404 `Cannot GET /nope/…`          |
| `GET /probe/memory`         | `process.memoryUsage()`, no collection                                          | the same                          |
| `GET /probe/collected`      | the same after `gc()`, when started with `--expose-gc`; only the suite calls it | the same                          |

The refused write is the one status that differs: 422 on Leyyo, 400 on NestJS, each framework's
default.

## Method

**The mix.** Twenty requests that repeat, the same for every row: 10 lists (ten different pages),
5 reads (200 different bikes), 2 writes, a bike the shop does not have, a path no route takes and
a write that breaks two rules. The unknown bike, the made-up path and the written bike are
different ones in every round, so anything keyed by the address, the id or the body would grow.
Every request has a `Correlation-Id` of its own, and an `X-Forwarded-For` naming one of 20,000
callers in turn; only the equipped rows read that header (`CALLER_IP_TRUSTED_PROXIES=127.0.0.1`,
`TRUST_PROXY=loopback`), so their limits count 20,000 callers, each far below its limit.

**The load.** `commands/measure.cjs` is the client: plain `node:http` over kept-alive
connections, an open loop at 250 requests a second (`--rate`): what is due is sent whether the
earlier answers came or not. An hour is 900,000 requests per row: 450,000 lists, 225,000 reads,
90,000 writes, 45,000 of each refusal. It counts every status; one that the mix does not expect is
kept in the results file and shown in the table.

**One row at a time.** A row is: start the application, 30 s of the mix that are not counted, the
minutes of `--minutes` (60 by default), 60 s without load, stop. The rows run one after the other,
one process at a time. One run per row by default: an hour is the point of the test; with
`--runs N` every table cell is the median with the lowest and the highest.

**The samples.** Every 5 s (`--sample-seconds`): the RSS of the process from `ps -o rss=`, and
`heapUsed`, `heapTotal` and `external` from `GET /probe/memory` of the sample, 720 samples a row.
No collection is forced, so `heapUsed` moves up and down with the collections the process runs by
itself. The equipped rows are also scraped every 15 s, as Prometheus would, and the series and
bytes of the scrape are kept.

**What the tables hold.**

- The RSS at the start (the first sample after the warm-up), at half time, at the end, its
  highest value, and after the 60 s without load.
- The slope of the RSS over the first half and over the second half, a least-squares line through
  the samples, in MiB per hour. A process that still fills its caches and grows its heap rises in
  the first half; what counts is the second.
- The floor of the heap: the lowest `heapUsed` of each of 30 windows of two minutes, which is
  close to what stays after a collection, and its slope over each half.
- `heapTotal` (start, highest, end), `external`, and the RSS that neither explains: the binary,
  the stacks, native allocations and pages the allocators have not given back.
- What each row was sent and answered, and the median and 99th percentile of the answer time in
  the first and the last tenth of the run, to see whether the service slows down as it ages.

**What the numbers do not say.** They are one machine and one operating system (macOS, where the
RSS keeps pages the allocator has freed until the system wants them; `workspaces/lazy-curve`,
"RSS on Linux", shows how far the two can be apart). A flat hour does not prove a flat week. The
load is one client on the loopback interface, with no slow clients, no TLS, no database. The
answer times are those of a client that shares the machine with the server. 250 requests a second
is far below what either framework can answer; the test is about time, not about throughput.

The results file is `results/soak-<date>.json` (kept in the repository): the Node.js version, the
platform, the processor, the package versions, the parameters, and every sample of every run.

## Results

### Does the RSS grow?

Not measured yet: `node workspaces/soak/commands/measure.cjs` has not run alone on the machine; the numbers come with that run. <!-- RESULTS-PENDING -->

### The heap

Not measured yet: `node workspaces/soak/commands/measure.cjs` has not run alone on the machine; the numbers come with that run. <!-- RESULTS-PENDING -->

### The load each row took

Not measured yet: `node workspaces/soak/commands/measure.cjs` has not run alone on the machine; the numbers come with that run. <!-- RESULTS-PENDING -->

### What a scrape holds, first to last

Not measured yet: `node workspaces/soak/commands/measure.cjs` has not run alone on the machine; the numbers come with that run. <!-- RESULTS-PENDING -->

## What each side keeps per request, and where it shows

| What                                 | Leyyo                                                                                                                                                                                   | NestJS                                                                                                                              | Where it shows                                            | Tests                        |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ---------------------------- |
| The correlation id                   | read from `Correlation-Id` or made, kept for the request and sent back; nothing is left after the answer that a collection does not free                                                | none (`workspaces/trace`)                                                                                                           | the floor of the heap, plain rows                         | nvl-t952                     |
| The metrics label set                | the server's own: the route template, and the empty route for a path no route takes; 4,000 new addresses add no series                                                                  | the team's choice in its interceptor; with the route template 4,000 new addresses add no series, and a path no route takes has none | "What a scrape holds"                                     | nvl-t961, nvl-t964           |
| The same, with the address           | not a choice the developer has for the server's metrics                                                                                                                                 | `request.path` as the label: 2,000 bike ids are over 20,000 series and over 2 MB more of every scrape, and nothing warns            | the row `nest-raw-label`                                  | nvl-t966                     |
| The rate-limit counters              | one per caller for all routes (the bucket `app`), in the memory of rate-limiter-flexible; gone with the window                                                                          | one per caller and route in the `Map` of the throttler's storage; gone with the `ttl`                                               | the floor of the heap, equipped rows                      | nvl-t962, nvl-t965           |
| A path no route takes                | not counted by the limit, counted by the metrics                                                                                                                                        | not counted by the limit, not in the metrics                                                                                        | –                                                         | nvl-t961 to nvl-t965         |
| The geo data of the caller's address | `@leyyo/caller-ip` loads the data of geoip-lite at the first caller with an address: about 104 MiB of buffers outside the heap, as its README says; `CALLER_IP_GEO=false` leaves it out | none: no lookup                                                                                                                     | `external` and the RSS at the start, Leyyo's equipped row | nvl-t963                     |
| Caches                               | none in either sample; the shelf is the only store and is bounded at 500 bikes                                                                                                          | the same                                                                                                                            | –                                                         | nvl-t953, nvl-t957           |
| Log lines                            | no line per request in production, the 404 and the 422 included                                                                                                                         | no line per request, the 404 and the 400 included                                                                                   | "Lines logged"                                            | nvl-t954, nvl-t957, nvl-t960 |

### What is checked, and what breaks silently if forgotten

| Step                            | Leyyo                                                                                                                      | NestJS                                                                                                                                |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| The label of an HTTP metric     | nothing to write and nothing to forget: the server labels by the route template (nvl-t961)                                 | the team writes it; the address instead of the template grows without an error or a warning, until the scrape is megabytes (nvl-t966) |
| The caller behind a proxy       | `CALLER_IP_TRUSTED_PROXIES`; without it every caller behind the proxy shares the proxy's counter (`workspaces/rate-limit`) | `trust proxy` of Express; without it the same (`workspaces/rate-limit`)                                                               |
| A store of the application      | the developer bounds it; neither framework checks a `Map` that grows                                                       | the same                                                                                                                              |
| The memory the geo lookup takes | on by default with the rate limit by address; a line of the README of `@leyyo/caller-ip`, no line of the log               | –                                                                                                                                     |

## The facts the suite asserts

The suite sends the mix as fast as the application answers, 20,000 requests a plain row, and
starts the applications with `--expose-gc`, so the probe can read what the process holds after a
collection. Unlike the measurement it does not wait for the collector; its facts are bounds with a
wide margin, true on a busy machine too.

| Fact                                                                                                                            | Leyyo                           | NestJS, Express              | NestJS, Fastify | Tests                        |
| ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ---------------------------- | --------------- | ---------------------------- |
| Every request of the mix gets its status, 20,000 of 20,000                                                                      | yes (422 for the refused write) | yes (400)                    | yes (400)       | nvl-t951, nvl-t955, nvl-t958 |
| After a collection the heap after 20,000 requests is under 2 times that after 2,000; the RSS under 3 times                      | yes                             | yes                          | yes             | nvl-t952, nvl-t956, nvl-t959 |
| The shelf holds 500 bikes after 2,000 were added                                                                                | yes                             | yes                          | yes             | nvl-t953, nvl-t957, nvl-t960 |
| No line is logged for a request                                                                                                 | yes                             | yes                          | yes             | nvl-t954, nvl-t957, nvl-t960 |
| Equipped: 4,000 addresses nobody asked for before add no `http_server_*` series                                                 | yes                             | yes, with the route template | not run         | nvl-t961, nvl-t964           |
| Equipped: a caller's counter is gone after the window, and after 10,000 callers the collected heap is under 2 times what it was | yes                             | yes                          | not run         | nvl-t962, nvl-t965           |

In one run of the suite (2026-12-04) the heap after a collection was 18.7 MiB after 2,000 requests
and 17.8 MiB after 20,000 on Leyyo, 24.5 and 24.6 MiB on NestJS with Express, 27.5 and 27.8 MiB
with Fastify; before and after the 10,000 callers 23.2 and 21.2 MiB on Leyyo's equipped row, 28.3
and 35.3 MiB on NestJS's. These are what the processes hold, not what they take from the system:
that is the RSS of the tables above.

## Code counted

Lines without blanks and comments.

| Row                              | Files                                                                                                                                           | Lines |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| Leyyo                            | 11: the entry and `shop.ts`, the guard, the namespace, the config, the server setup, the shelf, the DTOs, the controller, the probe and its DTO | 183   |
| NestJS, as documented            | 8: the entry, the module, the shelf, the record, the two DTOs, the controller, the probe                                                        | 148   |
| NestJS on Fastify                | 1 more: `fastify.main.ts`                                                                                                                       | 8     |
| Leyyo, equipped                  | 2 more: `equipped.main.ts`, `equipped/limit.ts`                                                                                                 | 11    |
| NestJS, equipped                 | 4 more: `equipped.main.ts`, the module, the interceptor, the metric definitions                                                                 | 73    |
| NestJS, the address as the label | 3 more, one word apart from the equipped interceptor                                                                                            | 44    |

The measurement is `commands/measure.cjs` (712 lines, no dependency); the suite's client is
`suite/test/load.ts` (197 lines).

## Where NestJS is ahead or equal

- **Ahead: less code for the plain shop**, 148 lines in 8 files against 183 in 11. Leyyo's count
  has a package guard, a namespace, a config class and an output DTO for the probe that the NestJS
  side does not need.
- **Ahead: no geo data.** Leyyo's rate limit by address comes with `@leyyo/caller-ip`, whose
  lookup holds about 104 MiB of buffers from the first caller on (nvl-t963); the throttler reads
  `req.ip` and holds nothing of the kind. `CALLER_IP_GEO=false` removes it on Leyyo.
- **Equal: what the process holds does not grow** on any row in the suite: the collected heap
  after 20,000 requests is within a few percent of the heap after 2,000 on all three plain rows
  (nvl-t952, nvl-t956, nvl-t959).
- **Equal: no line is logged for a request** in production, the refusals included (nvl-t954,
  nvl-t957, nvl-t960).
- **Equal: the counters of the limit end with their window** (nvl-t962, nvl-t965), and neither
  limit counts a path no route takes.
- **Equal: with the route template as the label the series stay as they are** (nvl-t961,
  nvl-t964). On NestJS that is the team's code; on Leyyo it is the server's.
- The rows of the hour, the level of the RSS among them, are in "Results".

## Findings against Leyyo

1. The equipped Leyyo row starts about 100 MiB above the plain one outside the heap: the geo data
   of `@leyyo/caller-ip`, loaded because the limit counts by address. The README of the package
   says so; the README of `@leyyo/caller-limit`, which a team follows to add the limit, does not,
   and no log line names it (nvl-t963).
2. A path no route takes is not counted by the limit of every call (nvl-t962): the answer has no
   `RateLimit` header and the caller's counter does not move. NestJS's throttler behaves the same
   (nvl-t965).

## Not measured

- The hour itself is not in the suite; it is the command, and its tables are pasted above.
- Linux, a container with a memory limit, and Node.js versions other than 24.22.1.
- More than an hour, more than 250 requests a second, slow clients, TLS, HTTP/2, a database or a
  cache behind the routes.
- The equipped rows on Fastify, and Redis as the store of either limit.
- Where the RSS outside the heap and the buffers goes: the tables show how much it is, not what
  holds it.
