# A soak test: an hour of steady load

Does the memory of the process grow when a service answers the same requests for an hour
(nvl-66)? Both sides run the same small shop API: a list, a read, a validated write, kept in
memory on a shelf that is bounded (200 seeded bikes and the last 300 added ones), so the
application's own data cannot grow. A command sends a steady request mix at a fixed rate to one
application at a time and samples its RSS and its heap from outside every five seconds, with no
forced collection; a suite asserts the short facts that do not depend on the clock.

```sh
npm test -w @leyyo/vs-nest-soak                         # nvl-t951 to nvl-t966, about 25 s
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
The suite of the equipped rows (nvl-t961 to nvl-t966) ran again on 2026-12-27 with `@leyyo/core`
2.0.315, `@leyyo/server` 2.0.167, `@leyyo/caller-ip` 2.0.20 and `@leyyo/app-infra` 2.0.42; all passed.
The hour of the three plain rows was measured last on 2026-12-29, with `@leyyo/core` 2.0.323,
`@leyyo/server` 2.0.172, `@leyyo/server-node` 2.0.49, `@leyyo/common-http` 2.0.103,
`@leyyo/security` 2.0.64, NestJS 12.7.6 and Fastify 5.12.10 ("Results"); the hour of the equipped
rows on 2026-12-11 and, for Leyyo's, 2026-12-12.

## The rows

| Row                                                          | Entry point             | What it is                                                                                                                                                                                              | In the real run |
| ------------------------------------------------------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Leyyo                                                        | `leyyo` `main`          | the shop on `@leyyo/server-node`                                                                                                                                                                        | by default      |
| NestJS, as documented (Express)                              | `nest` `main`           | the shop on the default adapter, with the global `ValidationPipe` of the documentation                                                                                                                  | by default      |
| NestJS on Fastify                                            | `nest` `fastify.main`   | the same module on `FastifyAdapter`, the other adapter of the documentation                                                                                                                             | by default      |
| Leyyo, with the rate limit and the metrics                   | `leyyo` `equipped.main` | plus `pipeline.use(registry.get(RateLimit))` of `@leyyo/caller-limit` (100 calls in 60 s per caller) and `import '@leyyo/app-infra'`                                                                    | `--rows all`    |
| NestJS (Express), with the throttler and the written metrics | `nest` `equipped.main`  | plus `@nestjs/throttler` as the `APP_GUARD` (100 calls in 60 s) and `/metrics` of `@willsoto/nestjs-prometheus` (community) filled by the team's interceptor, the "written" row of `workspaces/metrics` | `--rows all`    |
| NestJS (Express), the address as the metrics label           | `nest` `raw-label.main` | the same interceptor with one word changed, `request.path` for the route template: a mistake, not a way to run NestJS; first written, does not score                                                    | by name only    |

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

## Results (2026-12-29, core 2.0.323)

Measured 2026-12-29, 08:59 to 12:03 local time, `results/soak-2026-12-29.json`, with
`node workspaces/soak/commands/measure.cjs`: the three plain rows, one run of 60 minutes each, one
after the other in the order of the tables, on an Apple M3 Max (16 cores, 64 GiB), macOS, Node.js
24.22.1; `@leyyo/core` 2.0.323, `@leyyo/server` 2.0.172, NestJS 12.7.6 on Express 5.3.0 and Fastify
5.12.10. The load average was 1.67 at the start and 5.2 at the end (4.26 over the last five
minutes), so something else used the machine by the end; the load between was not recorded, and the
NestJS rows ran last. The equipped rows were not run again; their hour is in "The run of
2026-12-11" and "The Leyyo rows again, 2026-12-12".

### Does the RSS grow?

| Row                             | RSS at the start | at half time | at the end | highest   | Slope, first half | Slope, second half | After the idle time |
| ------------------------------- | ---------------- | ------------ | ---------- | --------- | ----------------- | ------------------ | ------------------- |
| Leyyo                           | 141.3 MiB        | 187.9 MiB    | 188.2 MiB  | 188.2 MiB | +90.66 MiB/h      | +0.7 MiB/h         | 126.5 MiB           |
| NestJS, as documented (Express) | 151.5 MiB        | 157.7 MiB    | 173.9 MiB  | 173.9 MiB | +25.69 MiB/h      | +44.84 MiB/h       | 173.9 MiB           |
| NestJS on Fastify               | 155.5 MiB        | 166.8 MiB    | 182.4 MiB  | 182.4 MiB | +37.32 MiB/h      | +43.52 MiB/h       | 182.4 MiB           |

- **At the end of the hour NestJS's process is the smaller one, by less than before.** 173.9 MiB on
  Express and 182.4 MiB on Fastify against 188.2 MiB on Leyyo: 14 MiB (8%) and 6 MiB (3%). It was
  63 and 76 MiB on 2026-12-24. Leyyo starts lower (141.3 against 151.5 and 155.5 MiB) and is
  above both from the second minute on.
- **The slopes show when a step came, not a steady growth.** On every row the RSS rises in steps
  when V8 enlarges the heap, and stays level between them. On Leyyo the large step (about 26 MiB) came at
  minute 16, in the first half; on NestJS it (about 13 MiB) came at minute 43 on Express and 44 on
  Fastify, in the second half. After their last step all three move by about 1 MiB or less to the
  end of the hour. So +0.7 against +44.84 and +43.52 MiB an hour is not a lead of Leyyo's.
- **After 60 s without load** Leyyo's RSS had fallen to 126.5 MiB and NestJS's had not moved. When
  V8 gives the memory back is timing (see "Against the run of 2026-12-11"), and nothing was read
  after 60 s, so this is not a finding either.

### The heap

| Row                             | `heapUsed` at the start | at the end | Floor, first window | Floor, last window | Floor slope, first half | Floor slope, second half | `heapTotal` start, highest, end | `external` start to end | RSS less `heapTotal` and `external`, start to end |
| ------------------------------- | ----------------------- | ---------- | ------------------- | ------------------ | ----------------------- | ------------------------ | ------------------------------- | ----------------------- | ------------------------------------------------- |
| Leyyo                           | 26 MiB                  | 49.7 MiB   | 26 MiB              | 22.6 MiB           | +4.07 MiB/h             | +1.42 MiB/h              | 59.1, 98.9, 98.9 MiB            | 4.2 to 4.7 MiB          | 77.9 to 84.6 MiB                                  |
| NestJS, as documented (Express) | 35.7 MiB                | 36.2 MiB   | 26.1 MiB            | 28.6 MiB           | +1.93 MiB/h             | -0.97 MiB/h              | 61.1, 62.6, 62.6 MiB            | 4.5 to 4.4 MiB          | 85.9 to 106.9 MiB                                 |
| NestJS on Fastify               | 32.6 MiB                | 41.9 MiB   | 29.8 MiB            | 30.1 MiB           | -0.29 MiB/h             | -5.66 MiB/h              | 64.3, 65.6, 65.6 MiB            | 4.3 to 6.3 MiB          | 86.9 to 110.4 MiB                                 |

The floor of `heapUsed` stays level on every row (Leyyo 26 to 22.6 MiB, Express 26.1 to 28.6 MiB,
Fastify 29.8 to 30.1 MiB): no row keeps what it handled. Leyyo's highest `heapTotal` is 98.9 MiB
against 62.6 and 65.6 MiB, 1.5 to 1.6 times NestJS's (2.6 times on 2026-12-24, about three times on
2026-12-11): V8 still reserves more for Leyyo while about the same stays alive.

### The load each row took

| Row                             | Sent   | Answered | Failed | Not sent | Unexpected status | p50 / p99, first tenth | p50 / p99, last tenth | Lines logged, start to end of load |
| ------------------------------- | ------ | -------- | ------ | -------- | ----------------- | ---------------------- | --------------------- | ---------------------------------- |
| Leyyo                           | 900000 | 900000   | 0      | 0        | none              | 0.9 / 1.9 ms           | 0.9 / 1.8 ms          | 4                                  |
| NestJS, as documented (Express) | 900000 | 900000   | 0      | 0        | none              | 0.9 / 1.7 ms           | 1.2 / 2.9 ms          | 10                                 |
| NestJS on Fastify               | 900000 | 900000   | 0      | 0        | none              | 1.1 / 2.9 ms           | 0.9 / 2.1 ms          | 10                                 |

The statuses, per kind of request:

| Row                             | list          | read          | write        | unknown bike | no route     | refused write |
| ------------------------------- | ------------- | ------------- | ------------ | ------------ | ------------ | ------------- |
| Leyyo                           | 200 × 450,000 | 200 × 225,000 | 201 × 90,000 | 404 × 45,000 | 404 × 45,000 | 422 × 45,000  |
| NestJS, as documented (Express) | 200 × 450,000 | 200 × 225,000 | 201 × 90,000 | 404 × 45,000 | 404 × 45,000 | 400 × 45,000  |
| NestJS on Fastify               | 200 × 450,000 | 200 × 225,000 | 201 × 90,000 | 404 × 45,000 | 404 × 45,000 | 400 × 45,000  |

Every one of the 900,000 requests was answered on every row. **The answer times name no winner.** In
the first tenth the median is 0.9 ms on Leyyo and on Express and 1.1 ms on Fastify, the p99 1.9
against 1.7 and 2.9 ms; in the last tenth the median is 0.9 against 1.2 and 0.9 ms, the p99 1.8
against 2.9 and 2.1 ms. Leyyo's are those of 2026-12-24 within 0.1 ms. NestJS's are higher than on
that day (0.7 and 1.2 ms on Express, 0.5 and 1 ms on Fastify), when it was ahead at both ends of the
hour. The NestJS rows ran in the later hours, and the machine was busier at the end of the run than
at its start; how much of the change that is was not measured. One run a row cannot say that Leyyo
became the faster one.

### The plain rows over the four runs

One run of 60 minutes per row and day; `-` where the row was not run.

| Figure                 | Row     | 2026-12-11, core 2.0.196 | 2026-12-12, core 2.0.216 | 2026-12-24, core 2.0.277 | 2026-12-29, core 2.0.323 |
| ---------------------- | ------- | ------------------------ | ------------------------ | ------------------------ | ------------------------ |
| RSS at the end         | Leyyo   | 306.9 MiB                | 310.4 MiB                | 215.2 MiB                | 188.2 MiB                |
| RSS at the end         | Express | 176 MiB                  | -                        | 152 MiB                  | 173.9 MiB                |
| RSS at the end         | Fastify | 185.7 MiB                | -                        | 139.3 MiB                | 182.4 MiB                |
| RSS slope, second half | Leyyo   | +3.66 MiB/h              | +5.98 MiB/h              | -36.39 MiB/h             | +0.7 MiB/h               |
| RSS slope, second half | Express | +48.86 MiB/h             | -                        | +44.01 MiB/h             | +44.84 MiB/h             |
| RSS slope, second half | Fastify | +68.86 MiB/h             | -                        | +6.74 MiB/h              | +43.52 MiB/h             |
| `heapTotal`, highest   | Leyyo   | 200.2 MiB                | 200.3 MiB                | 162.8 MiB                | 98.9 MiB                 |
| `heapTotal`, highest   | Express | 63.1 MiB                 | -                        | 62.1 MiB                 | 62.6 MiB                 |
| `heapTotal`, highest   | Fastify | 65.6 MiB                 | -                        | 65.1 MiB                 | 65.6 MiB                 |
| p50 / p99, first tenth | Leyyo   | 1.1 / 3.3 ms             | 1.1 / 2.9 ms             | 0.8 / 2 ms               | 0.9 / 1.9 ms             |
| p50 / p99, first tenth | Express | 0.8 / 1.8 ms             | -                        | 0.7 / 1.2 ms             | 0.9 / 1.7 ms             |
| p50 / p99, first tenth | Fastify | 0.6 / 1.3 ms             | -                        | 0.5 / 1 ms               | 1.1 / 2.9 ms             |
| p50 / p99, last tenth  | Leyyo   | 1.1 / 2.9 ms             | 1.1 / 2.7 ms             | 0.8 / 1.8 ms             | 0.9 / 1.8 ms             |
| p50 / p99, last tenth  | Express | 0.6 / 1.5 ms             | -                        | 0.7 / 1.1 ms             | 1.2 / 2.9 ms             |
| p50 / p99, last tenth  | Fastify | 0.7 / 1.7 ms             | -                        | 0.6 / 1 ms               | 0.9 / 2.1 ms             |

NestJS's RSS at the end moves by 24 MiB (Express) and 46 MiB (Fastify) between the runs of
one application, so a gap of 6 to 14 MiB in one run is small against what a repeat can change.

## The run of 2026-12-11 (core 2.0.196), with the equipped rows

The plain rows are superseded by "Results"; this is the last run of the NestJS row with the
throttler and the metrics, and of the row with the address as the label.

### Does the RSS grow?

Measured 2026-12-11, 21:33 to 03:42, `results/soak-2026-12-11.json`: one run of 60 minutes per row, one row at a time, on an Apple M3 Max (16 cores, 64 GiB), macOS, Node.js 24.22.1; `@leyyo/core` 2.0.196, `@leyyo/server` 2.0.101 (the other versions are in the JSON). Nothing else ran a test, a build or a container meanwhile (load average 2.9 at the start, 0.9 at the end); the machine ran on its battery for the first four hours and on power for the last two (rows 5 and 6).

| Row                                                            | RSS at the start | at half time | at the end | highest    | Slope, first half | Slope, second half | After the idle time |
| -------------------------------------------------------------- | ---------------- | ------------ | ---------- | ---------- | ----------------- | ------------------ | ------------------- |
| Leyyo                                                          | 208.1 MiB        | 304.3 MiB    | 306.9 MiB  | 306.9 MiB  | +101.57 MiB/h     | +3.66 MiB/h        | 306.9 MiB           |
| NestJS, as documented (Express)                                | 149.6 MiB        | 158.8 MiB    | 176 MiB    | 176 MiB    | +31.62 MiB/h      | +48.86 MiB/h       | 176 MiB             |
| NestJS on Fastify                                              | 151.8 MiB        | 161.7 MiB    | 185.7 MiB  | 185.7 MiB  | +42.72 MiB/h      | +68.86 MiB/h       | 185.7 MiB           |
| Leyyo, with the rate limit and the metrics                     | 356 MiB          | 449.5 MiB    | 451.6 MiB  | 452.5 MiB  | +66.99 MiB/h      | +5.05 MiB/h        | 303 MiB             |
| NestJS (Express), with the throttler and the written metrics   | 184 MiB          | 284.5 MiB    | 299.8 MiB  | 299.8 MiB  | +172.96 MiB/h     | +24.36 MiB/h       | 295.4 MiB           |
| NestJS (Express), the address as the metrics label (a mistake) | 157.5 MiB        | 1988.3 MiB   | 4065.1 MiB | 4326.2 MiB | +3812.23 MiB/h    | +4191.16 MiB/h     | 4344.3 MiB          |

Leyyo starts higher (208 against 150 MiB) and grows in the first half, then settles: +3.7 MiB an hour in the second half, against +48.9 on NestJS with Express and +68.9 with Fastify, whose RSS still rose at the end of the hour. At the end of the hour Leyyo's process is still the largest of the plain rows (307 against 176 and 186 MiB). With the address as the label, NestJS reaches 4.3 GiB and still grows 4.2 GiB an hour.

### The heap

| Row                                                            | `heapUsed` at the start | at the end | Floor, first window | Floor, last window | Floor slope, first half | Floor slope, second half | `heapTotal` start, highest, end | `external` start to end | RSS less `heapTotal` and `external`, start to end |
| -------------------------------------------------------------- | ----------------------- | ---------- | ------------------- | ------------------ | ----------------------- | ------------------------ | ------------------------------- | ----------------------- | ------------------------------------------------- |
| Leyyo                                                          | 59.3 MiB                | 45.8 MiB   | 22.2 MiB            | 24.2 MiB           | +12.03 MiB/h            | -6.18 MiB/h              | 152.2, 200.2, 192.7 MiB         | 4.5 to 5.3 MiB          | 51.4 to 108.8 MiB                                 |
| NestJS, as documented (Express)                                | 26.7 MiB                | 39.2 MiB   | 26 MiB              | 27.7 MiB           | +1.13 MiB/h             | -2.7 MiB/h               | 60.6, 63.1, 63.1 MiB            | 4.2 to 4.5 MiB          | 84.8 to 108.3 MiB                                 |
| NestJS on Fastify                                              | 35.4 MiB                | 39.8 MiB   | 29 MiB              | 30.2 MiB           | -1.14 MiB/h             | -4.13 MiB/h              | 64.3, 65.6, 65.6 MiB            | 4.3 to 6.3 MiB          | 83.2 to 113.7 MiB                                 |
| Leyyo, with the rate limit and the metrics                     | 76.7 MiB                | 105.6 MiB  | 32.9 MiB            | 42.9 MiB           | +1.83 MiB/h             | +0.38 MiB/h              | 162.4, 241.2, 224.8 MiB         | 109.5 to 117.5 MiB      | 84.1 to 109.3 MiB                                 |
| NestJS (Express), with the throttler and the written metrics   | 46.9 MiB                | 86.7 MiB   | 43.6 MiB            | 44.2 MiB           | +7.91 MiB/h             | -0.21 MiB/h              | 98.3, 185.2, 182.9 MiB          | 4.4 to 4.9 MiB          | 81.2 to 112 MiB                                   |
| NestJS (Express), the address as the metrics label (a mistake) | 31.9 MiB                | 118.1 MiB  | 29.4 MiB            | 68.8 MiB           | -17.51 MiB/h            | +5.09 MiB/h              | 63.3, 653.2, 269.9 MiB          | 4.3 to 5.1 MiB          | 89.9 to 3790.1 MiB                                |

The floor of `heapUsed` stays flat on every row (Leyyo 22.2 to 24.2 MiB, NestJS 26.0 to 27.7 MiB): no row keeps what it handled. Leyyo's `heapTotal` is about three times NestJS's (152 to 200 MiB against 61 to 63 MiB), so the larger RSS is heap the engine keeps for garbage made per request, not data kept; the `external` of about 110 MiB of the equipped Leyyo row is geoip-lite (nvl-t963).

### The load each row took

| Row                                                            | Sent   | Answered | Failed | Not sent | Unexpected status | p50 / p99, first tenth | p50 / p99, last tenth | Lines logged, start to end of load |
| -------------------------------------------------------------- | ------ | -------- | ------ | -------- | ----------------- | ---------------------- | --------------------- | ---------------------------------- |
| Leyyo                                                          | 900000 | 900000   | 0      | 0        | none              | 1.1 / 3.3 ms           | 1.1 / 2.9 ms          | 4                                  |
| NestJS, as documented (Express)                                | 900000 | 899999   | 1      | 0        | none              | 0.8 / 1.8 ms           | 0.6 / 1.5 ms          | 10                                 |
| NestJS on Fastify                                              | 900000 | 900000   | 0      | 0        | none              | 0.6 / 1.3 ms           | 0.7 / 1.7 ms          | 10                                 |
| Leyyo, with the rate limit and the metrics                     | 900000 | 900000   | 0      | 0        | none              | 1.3 / 3.5 ms           | 1 / 2.7 ms            | 5                                  |
| NestJS (Express), with the throttler and the written metrics   | 900000 | 900000   | 0      | 0        | none              | 0.8 / 2.1 ms           | 0.9 / 2.2 ms          | 15                                 |
| NestJS (Express), the address as the metrics label (a mistake) | 900000 | 900000   | 0      | 0        | none              | 0.8 / 2.3 ms           | 0.7 / 196.6 ms        | 14                                 |

The statuses of the first run, per kind of request:

| Row                                                            | list          | read          | write        | unknown bike | no route     | refused write |
| -------------------------------------------------------------- | ------------- | ------------- | ------------ | ------------ | ------------ | ------------- |
| Leyyo                                                          | 200 × 450,000 | 200 × 225,000 | 201 × 90,000 | 404 × 45,000 | 404 × 45,000 | 422 × 45,000  |
| NestJS, as documented (Express)                                | 200 × 449,999 | 200 × 225,000 | 201 × 90,000 | 404 × 45,000 | 404 × 45,000 | 400 × 45,000  |
| NestJS on Fastify                                              | 200 × 450,000 | 200 × 225,000 | 201 × 90,000 | 404 × 45,000 | 404 × 45,000 | 400 × 45,000  |
| Leyyo, with the rate limit and the metrics                     | 200 × 450,000 | 200 × 225,000 | 201 × 90,000 | 404 × 45,000 | 404 × 45,000 | 422 × 45,000  |
| NestJS (Express), with the throttler and the written metrics   | 200 × 450,000 | 200 × 225,000 | 201 × 90,000 | 404 × 45,000 | 404 × 45,000 | 400 × 45,000  |
| NestJS (Express), the address as the metrics label (a mistake) | 200 × 450,000 | 200 × 225,000 | 201 × 90,000 | 404 × 45,000 | 404 × 45,000 | 400 × 45,000  |

No row slows down as it ages: the answer times of the last tenth are those of the first, except the mistake row (p99 196.6 ms at the end). NestJS answers faster on every plain row (p50 0.6 to 0.8 ms against 1.1 ms, p99 1.3 to 1.8 ms against 2.9 to 3.3 ms). One request of 900,000 failed on NestJS with Express; none on any other row.

### What a scrape holds, first to last

| Row                                                            | Scrapes | Series, first scrape | Series, last scrape | `http_server_*` series, first | last   | Bytes of a scrape, first | last     |
| -------------------------------------------------------------- | ------- | -------------------- | ------------------- | ----------------------------- | ------ | ------------------------ | -------- |
| Leyyo, with the rate limit and the metrics                     | 242     | 194                  | 209                 | 77                            | 92     | 27827                    | 30238    |
| NestJS (Express), with the throttler and the written metrics   | 242     | 179                  | 194                 | 62                            | 77     | 16480                    | 18005    |
| NestJS (Express), the address as the metrics label (a mistake) | 242     | 6538                 | 681553              | 6421                          | 681436 | 606558                   | 63731328 |

With the route template both equipped rows add 15 series over the hour, the first scrapes' new status codes. With the address as the label, NestJS grows from 6,538 to 681,553 series and a scrape from 0.6 MB to 64 MB.

**Which row scores (nvl-1066).** The bounded-series comparison is Leyyo's equipped row against
NestJS's equipped row, both with the route template: 209 against 194 series at the last scrape,
15 more over the hour on each, so **equal** (nvl-t961, nvl-t964). The row with the address as the
label is a mistake this sample made on purpose (`nest/src/raw-label/raw-label.interceptor.ts:13-14,
29`, one word changed); it is kept only as "first written", to show what that mistake costs, and
does not score: no NestJS document or package writes `request.path` as a metrics label. What is
left for Leyyo is narrower and is a risk, not a result: on Leyyo the label is the server's and
cannot be written wrong; on NestJS it is the team's interceptor, and the wrong word grows without
a warning (nvl-t966).

## The Leyyo rows again, 2026-12-12 (core 2.0.216)

Measured 2026-12-12, 14:37 to 16:40, `results/soak-2026-12-12.json`, with `node workspaces/soak/commands/measure.cjs --rows leyyo,leyyo-equipped`: the two Leyyo rows only, one run of 60 minutes each, on the same Apple M3 Max, macOS, Node.js 24.22.1; `@leyyo/core` 2.0.216, `@leyyo/server` 2.0.105. Load average about 2.5 at the start and 1.5 at the end. The machine started on its battery and was on power at the end; when it switched is not recorded. The NestJS rows were not run again that day; the tables of 2026-12-11 above hold them.

### Does the RSS grow?

| Row                                        | RSS at the start | at half time | at the end | highest   | Slope, first half | Slope, second half | After the idle time |
| ------------------------------------------ | ---------------- | ------------ | ---------- | --------- | ----------------- | ------------------ | ------------------- |
| Leyyo                                      | 173.2 MiB        | 307.1 MiB    | 310.4 MiB  | 310.4 MiB | +59.24 MiB/h      | +5.98 MiB/h        | 310.4 MiB           |
| Leyyo, with the rate limit and the metrics | 355.6 MiB        | 455.3 MiB    | 459.4 MiB  | 460.2 MiB | +66.05 MiB/h      | +7.45 MiB/h        | 460.1 MiB           |

### The heap

| Row                                        | `heapUsed` at the start | at the end | Floor, first window | Floor, last window | Floor slope, first half | Floor slope, second half | `heapTotal` start, highest, end | `external` start to end | RSS less `heapTotal` and `external`, start to end |
| ------------------------------------------ | ----------------------- | ---------- | ------------------- | ------------------ | ----------------------- | ------------------------ | ------------------------------- | ----------------------- | ------------------------------------------------- |
| Leyyo                                      | 44.9 MiB                | 77.6 MiB   | 25 MiB              | 20.9 MiB           | +12.64 MiB/h            | -18.2 MiB/h              | 91.9, 200.3, 190.5 MiB          | 4.8 to 12 MiB           | 76.5 to 107.9 MiB                                 |
| Leyyo, with the rate limit and the metrics | 40.3 MiB                | 52.2 MiB   | 40.3 MiB            | 43.7 MiB           | -2.21 MiB/h             | -0.02 MiB/h              | 161.1, 241, 170.9 MiB           | 109.2 to 108.4 MiB      | 85.3 to 180.1 MiB                                 |

### The load each row took

| Row                                        | Sent   | Answered | Failed | Not sent | Unexpected status | p50 / p99, first tenth | p50 / p99, last tenth | Lines logged, start to end of load |
| ------------------------------------------ | ------ | -------- | ------ | -------- | ----------------- | ---------------------- | --------------------- | ---------------------------------- |
| Leyyo                                      | 900000 | 900000   | 0      | 0        | none              | 1.1 / 2.9 ms           | 1.1 / 2.7 ms          | 4                                  |
| Leyyo, with the rate limit and the metrics | 900000 | 900000   | 0      | 0        | none              | 1.3 / 3.5 ms           | 1.3 / 3 ms            | 5                                  |

The statuses, per kind of request:

| Row                                        | list          | read          | write        | unknown bike | no route     | refused write |
| ------------------------------------------ | ------------- | ------------- | ------------ | ------------ | ------------ | ------------- |
| Leyyo                                      | 200 × 450,000 | 200 × 225,000 | 201 × 90,000 | 404 × 45,000 | 404 × 45,000 | 422 × 45,000  |
| Leyyo, with the rate limit and the metrics | 200 × 450,000 | 200 × 225,000 | 201 × 90,000 | 404 × 45,000 | 404 × 45,000 | 422 × 45,000  |

### What a scrape holds, first to last

| Row                                        | Scrapes | Series, first scrape | Series, last scrape | `http_server_*` series, first | last | Bytes of a scrape, first | last  |
| ------------------------------------------ | ------- | -------------------- | ------------------- | ----------------------------- | ---- | ------------------------ | ----- |
| Leyyo, with the rate limit and the metrics | 242     | 194                  | 209                 | 77                            | 92   | 27826                    | 30242 |

### Against the run of 2026-12-11 (core 2.0.196)

| Row             | Figure                    | 2026-12-11, core 2.0.196 | 2026-12-12, core 2.0.216 |
| --------------- | ------------------------- | ------------------------ | ------------------------ |
| Leyyo           | RSS at the start          | 208 MiB                  | 173 MiB                  |
| Leyyo           | RSS at the end            | 307 MiB                  | 310 MiB                  |
| Leyyo           | RSS slope, second half    | +3.7 MiB/h               | +6.0 MiB/h               |
| Leyyo           | `heapTotal` at the start  | 152 MiB                  | 92 MiB                   |
| Leyyo           | p50, first and last tenth | 1.1 and 1.1 ms           | 1.1 and 1.1 ms           |
| Leyyo, equipped | RSS at the start          | 356 MiB                  | 356 MiB                  |
| Leyyo, equipped | RSS at the end            | 452 MiB                  | 459 MiB                  |
| Leyyo, equipped | RSS slope, second half    | +5.1 MiB/h               | +7.5 MiB/h               |
| Leyyo, equipped | RSS after the idle time   | 303 MiB                  | 460 MiB                  |
| Leyyo, equipped | p50, first and last tenth | 1.3 and 1.0 ms           | 1.3 and 1.3 ms           |

The floor of `heapUsed` is flat on both runs (plain row 22.2 to 24.2 MiB, then 25.0 to 20.9 MiB), the series of a scrape are the same (194 to 209), and no request failed.

The per-request garbage cut in `@leyyo/core` 2.0.212 to 2.0.214, as Leyyo's developer reports it, made the start smaller: the plain process begins 35 MiB lower, with a `heapTotal` of 92 MiB instead of 152. It did not change where the process settles under a long load: about 310 MiB at the end of the hour, still well above NestJS's 176 MiB (Express) and 186 MiB (Fastify) of 2026-12-11. The slope of the second half is a little steeper than on 2026-12-11, not flatter.

The NestJS rows were not run again, so a comparison across the two days mixes two states of the same machine: another load average, the power source (this run started on the battery and its switch to power is not recorded), and whatever else ran meanwhile. Differences of a few MiB or a few MiB an hour between the two days are within that. The idle time after the load is 60 s; V8 gives the memory of a loaded heap back on its own between 60 and 120 s of idle (seen by Leyyo's developer on three core versions), so whether the RSS after the idle time has fallen yet (303 MiB on 2026-12-11, 460 MiB on 2026-12-12 on the equipped row) is timing, not a finding.

## The plain rows again, 2026-12-24 (core 2.0.277)

Superseded by "Results".

Measured 2026-12-24, 05:02 to 08:07 local time, `results/soak-2026-12-24.json`, with
`node workspaces/soak/commands/measure.cjs`: the three rows, one run of 60 minutes each, the same
machine and Node.js 24.22.1; the load average 3.3 at the start and 2.6 at the end. `@leyyo/core`
2.0.277, `@leyyo/server` 2.0.143, `@leyyo/server-node` 2.0.41; NestJS 12.6.3.

#### Does the RSS grow?

| Row                             | RSS at the start | at half time | at the end | highest   | Slope, first half | Slope, second half | After the idle time |
| ------------------------------- | ---------------- | ------------ | ---------- | --------- | ----------------- | ------------------ | ------------------- |
| Leyyo                           | 131.6 MiB        | 229.7 MiB    | 215.2 MiB  | 231 MiB   | +85.76 MiB/h      | -36.39 MiB/h       | 215.2 MiB           |
| NestJS, as documented (Express) | 139.1 MiB        | 136.7 MiB    | 152 MiB    | 152 MiB   | +22.56 MiB/h      | +44.01 MiB/h       | 152 MiB             |
| NestJS on Fastify               | 146.3 MiB        | 138 MiB      | 139.3 MiB  | 151.8 MiB | +19.81 MiB/h      | +6.74 MiB/h        | 139.3 MiB           |

#### The heap

| Row                             | `heapUsed` at the start | at the end | Floor, first window | Floor, last window | Floor slope, first half | Floor slope, second half | `heapTotal` start, highest, end | `external` start to end | RSS less `heapTotal` and `external`, start to end |
| ------------------------------- | ----------------------- | ---------- | ------------------- | ------------------ | ----------------------- | ------------------------ | ------------------------------- | ----------------------- | ------------------------------------------------- |
| Leyyo                           | 30.3 MiB                | 36.8 MiB   | 23.8 MiB            | 25.1 MiB           | -2.72 MiB/h             | -0.98 MiB/h              | 59.5, 162.8, 158.8 MiB          | 4.2 to 4.4 MiB          | 67.8 to 52 MiB                                    |
| NestJS, as documented (Express) | 26.3 MiB                | 30.9 MiB   | 26 MiB              | 27.7 MiB           | +1.07 MiB/h             | +0.22 MiB/h              | 60.6, 62.1, 61.8 MiB            | 4.2 to 4.3 MiB          | 74.2 to 85.9 MiB                                  |
| NestJS on Fastify               | 35 MiB                  | 33.4 MiB   | 29.2 MiB            | 33 MiB             | -1.17 MiB/h             | -1.45 MiB/h              | 64.1, 65.1, 64.6 MiB            | 4.3 to 6.3 MiB          | 77.9 to 68.4 MiB                                  |

#### The load each row took

| Row                             | Sent   | Answered | Failed | Not sent | Unexpected status | p50 / p99, first tenth | p50 / p99, last tenth | Lines logged, start to end of load |
| ------------------------------- | ------ | -------- | ------ | -------- | ----------------- | ---------------------- | --------------------- | ---------------------------------- |
| Leyyo                           | 900000 | 900000   | 0      | 0        | none              | 0.8 / 2 ms             | 0.8 / 1.8 ms          | 4                                  |
| NestJS, as documented (Express) | 900000 | 900000   | 0      | 0        | none              | 0.7 / 1.2 ms           | 0.7 / 1.1 ms          | 10                                 |
| NestJS on Fastify               | 900000 | 900000   | 0      | 0        | none              | 0.5 / 1 ms             | 0.6 / 1 ms            | 10                                 |

The statuses of the first run, per kind of request:

| Row                             | list          | read          | write        | unknown bike | no route     | refused write |
| ------------------------------- | ------------- | ------------- | ------------ | ------------ | ------------ | ------------- |
| Leyyo                           | 200 × 450,000 | 200 × 225,000 | 201 × 90,000 | 404 × 45,000 | 404 × 45,000 | 422 × 45,000  |
| NestJS, as documented (Express) | 200 × 450,000 | 200 × 225,000 | 201 × 90,000 | 404 × 45,000 | 404 × 45,000 | 400 × 45,000  |
| NestJS on Fastify               | 200 × 450,000 | 200 × 225,000 | 201 × 90,000 | 404 × 45,000 | 404 × 45,000 | 400 × 45,000  |

Against 2026-12-11 (core 2.0.196):

- **Leyyo holds much less, and still more than NestJS.** It starts at 131.6 MiB (208.1 MiB) and ends
  at 215.2 MiB (306.9 MiB); NestJS ends at 152 MiB on Express and 139.3 MiB on Fastify. The highest
  `heapTotal` is 162.8 MiB (200.2 MiB) against 62 MiB and 65 MiB.
- **No leak on either side.** Leyyo's heap floor stays at 23.8 MiB to 25.1 MiB in the hour, its slope
  below zero in both halves; what grows is the heap V8 keeps reserved, not what stays alive.
- **Leyyo answers faster than on 2026-12-11, NestJS is still ahead.** The p99 is 2 ms and 1.8 ms
  (3.3 ms and 2.9 ms) against 1.2 ms and 1.1 ms on Express and 1 ms on Fastify; every one of the
  900,000 requests was answered on every row.

## What each side keeps per request, and where it shows

| What                                 | Leyyo                                                                                                                                                                                                                                    | NestJS                                                                                                                              | Where it shows                                                                            | Tests                        |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------- |
| The correlation id                   | read from `Correlation-Id` or made, kept for the request and sent back; nothing is left after the answer that a collection does not free                                                                                                 | none (`workspaces/trace`)                                                                                                           | the floor of the heap, plain rows                                                         | nvl-t952                     |
| The metrics label set                | the server's own: the route template, and the empty route for a path no route takes; 4,000 new addresses add no series                                                                                                                   | the team's choice in its interceptor; with the route template 4,000 new addresses add no series, and a path no route takes has none | "What a scrape holds"                                                                     | nvl-t961, nvl-t964           |
| The same, with the address           | not a choice the developer has for the server's metrics                                                                                                                                                                                  | `request.path` as the label: 2,000 bike ids are over 20,000 series and over 2 MB more of every scrape, and nothing warns            | the row `nest-raw-label`                                                                  | nvl-t966                     |
| The rate-limit counters              | one per caller for all routes (the bucket `app`), in the memory of rate-limiter-flexible; gone with the window                                                                                                                           | one per caller and route in the `Map` of the throttler's storage; gone with the `ttl`                                               | the floor of the heap, equipped rows                                                      | nvl-t962, nvl-t965           |
| A path no route takes                | not counted by the limit, counted by the metrics                                                                                                                                                                                         | not counted by the limit, not in the metrics                                                                                        | –                                                                                         | nvl-t961 to nvl-t965         |
| The geo data of the caller's address | none since `@leyyo/caller-ip` 2.0.20: the lookup is off by default; `CALLER_IP_GEO=true` loads the data of geoip-lite at the first caller with an address, about 104 MiB of buffers outside the heap (up to 2.0.19 it was on by default) | none: no lookup                                                                                                                     | `external` and the RSS at the start, Leyyo's equipped row up to `@leyyo/caller-ip` 2.0.19 | nvl-t963                     |
| Caches                               | none in either sample; the shelf is the only store and is bounded at 500 bikes                                                                                                                                                           | the same                                                                                                                            | –                                                                                         | nvl-t953, nvl-t957           |
| Log lines                            | no line per request in production, the 404 and the 422 included                                                                                                                                                                          | no line per request, the 404 and the 400 included                                                                                   | "Lines logged"                                                                            | nvl-t954, nvl-t957, nvl-t960 |

### What is checked, and what breaks silently if forgotten

| Step                            | Leyyo                                                                                                                      | NestJS                                                                                                                                |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| The label of an HTTP metric     | nothing to write and nothing to forget: the server labels by the route template (nvl-t961)                                 | the team writes it; the address instead of the template grows without an error or a warning, until the scrape is megabytes (nvl-t966) |
| The caller behind a proxy       | `CALLER_IP_TRUSTED_PROXIES`; without it every caller behind the proxy shares the proxy's counter (`workspaces/rate-limit`) | `trust proxy` of Express; without it the same (`workspaces/rate-limit`)                                                               |
| A store of the application      | the developer bounds it; neither framework checks a `Map` that grows                                                       | the same                                                                                                                              |
| The memory the geo lookup takes | off by default since `@leyyo/caller-ip` 2.0.20; on with `CALLER_IP_GEO=true`, as its README says                           | –                                                                                                                                     |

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

- **Ahead in the count, close on the same work: the plain shop**, 148 lines in 8 files against 183
  in 11. The probe is the measurement's, not the shop's: without it (and its import) the shop is
  137 lines in 9 files against 126 in 7, and 131 with a `main.ts` of its own in place of the
  shared `bootstrap` (+5). Of the 6 lines left, 4 are the package guard, which NestJS has no
  counterpart of (a second copy of the application's packages fails at start), and 2 the
  namespace (recounted 2026-12-27, nvl-1061). The probe itself is 45 lines against 21: Leyyo's
  answer has an output DTO, so the memory is typed in the API document.
- **Equal since `@leyyo/caller-ip` 2.0.20 (2026-12-27): no geo data.** Leyyo's rate limit by
  address comes with `@leyyo/caller-ip`, whose lookup is now off by default; neither side holds
  geo data (nvl-t963). Up to 2.0.19 the lookup was on and held about 104 MiB of buffers from the
  first caller on, where the throttler reads `req.ip`; the measured tables of 2026-12-11 and
  2026-12-12 are of such versions, so the equipped Leyyo row's RSS and `external` there include it.
- **Equal: what the process holds does not grow** on any row in the suite: the collected heap
  after 20,000 requests is within a few percent of the heap after 2,000 on all three plain rows
  (nvl-t952, nvl-t956, nvl-t959).
- **Equal: no line is logged for a request** in production, the refusals included (nvl-t954,
  nvl-t957, nvl-t960).
- **Equal: the counters of the limit end with their window** (nvl-t962, nvl-t965), and neither
  limit counts a path no route takes.
- **Equal: with the route template as the label the series stay as they are** (nvl-t961,
  nvl-t964). On NestJS that is the team's code; on Leyyo it is the server's. This is the row
  that scores for bounded series; the row with the address as the label is a mistake of this
  sample and does not.
- **Ahead: the RSS at the end of the hour**, 173.9 MiB on Express and 182.4 MiB on Fastify against
  188.2 MiB (2026-12-29, one run a row), with a `heapTotal` of at most 62.6 and 65.6 against
  98.9 MiB. The gap was 131 MiB to Express on 2026-12-11 and 63 MiB on 2026-12-24.
- **No winner in the last run: the answer times.** NestJS was ahead in the runs of 2026-12-11 and
  2026-12-24; on 2026-12-29 the medians are equal at the start of the hour and Express's is the
  higher one at its end, on a machine that was busier by then ("The load each row took").
- **Equal: the growth of the RSS and the floor of the heap.** The floor is level on every row, and
  the slope of the RSS only tells in which half V8 enlarged the heap.
- The hour of the equipped rows is in "The run of 2026-12-11" and, for Leyyo's, in "The Leyyo rows
  again, 2026-12-12 (core 2.0.216)".

## Findings against Leyyo

1. Fixed in `@leyyo/caller-ip` 2.0.20 (2026-12-27): the equipped Leyyo row started about 100 MiB
   above the plain one outside the heap, the geo data of `@leyyo/caller-ip` loaded because the
   limit counts by address, with no log line naming it. The lookup is now off by default and
   `CALLER_IP_GEO=true` turns it on (nvl-t963).
2. A path no route takes is not counted by the limit of every call (nvl-t962): the answer has no
   `RateLimit` header and the caller's counter does not move. NestJS's throttler behaves the same
   (nvl-t965).

## Left as it is, on purpose

- **Every route declares its answer.** The probe's `MemoryDto` (22 lines) is the price of
  `@Output`: the answer is typed in the API document, which the NestJS probe, returning a plain
  object, does not give.
- **The package guard and the namespace stay in a small application** (6 lines): the guard
  stops a second copy of the application's packages at start, and the namespace names its
  classes in the API document and the logs.

## Not measured

- The hour itself is not in the suite; it is the command, and its tables are pasted above.
- A repeat of the hour: one run per row and day, so no range says how far two runs lie apart.
- The equipped rows on the versions of 2026-12-29.
- Linux, a container with a memory limit, and Node.js versions other than 24.22.1.
- More than an hour, more than 250 requests a second, slow clients, TLS, HTTP/2, a database or a
  cache behind the routes.
- The equipped rows on Fastify, and Redis as the store of either limit.
- Where the RSS outside the heap and the buffers goes: the tables show how much it is, not what
  holds it.
