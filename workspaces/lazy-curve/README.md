# Lazy loading: where it pays

A follow-up of `workspaces/lazy` (nvl-9), which found that NestJS's `LazyModuleLoader` keeps the
area packages out of the start as well as Leyyo's units do, and that the first call to an area
costs the same on both. Lazy loading is no use when every area is loaded anyway, so this topic
calls twenty areas slowly, as a process meets them over its life: some every minute, some once a
week, some never. The same for four scheduled jobs. Since 2026-12-02 it also runs the rare heavy
areas and the weekly export in a worker per call (Leyyo's `@Isolated()`, NestJS with a
hand-written `worker_threads` worker and with Piscina), to see whether memory comes back after
such a call, and has an eager Leyyo row (nvl-76). Part of todos nvl-68 and nvl-76 of
leyyo/common-mono; the results are also in the README of the repository.

## The areas

Twenty areas, each with a controller, a service and a real npm package of its own; the five heavy
packages of nvl-9 are spread over the order, the others are lighter. The packages are the same on
every side, from the same `node_modules`. The order is the order of the step curve; the frequency
is that of the simulated week.

| #   | Area          | Package (version)         | Frequency  | What the service does                        |
| --- | ------------- | ------------------------- | ---------- | -------------------------------------------- |
| 1   | rentals       | luxon 3.7.2               | per minute | the return date in Izmir time                |
| 2   | coupons       | nanoid 3.3.20             | per minute | a coupon code                                |
| 3   | profiles      | class-transformer 0.5.1   | daily      | a rider mapped in and out of a class         |
| 4   | contacts      | libphonenumber-js 1.13.17 | hourly     | a phone number in the international form     |
| 5   | billing       | stripe 23.2.0             | per minute | an invoice line; no call to Stripe           |
| 6   | signup        | validator 13.15.35        | hourly     | an email address checked                     |
| 7   | reviews       | html-entities 2.6.0       | hourly     | a review escaped for HTML                    |
| 8   | settings      | smol-toml 1.9.1           | hourly     | settings read and written as TOML            |
| 9   | reports       | pdfkit 0.21.0             | daily      | the monthly report as a PDF in memory        |
| 10  | config        | yaml 2.9.1                | daily      | the public config as YAML                    |
| 11  | webhooks      | ajv 6.15.0                | never      | a partner's webhook checked by a JSON schema |
| 12  | maintenance   | croner 11.0.1             | never      | the next maintenance slot of a cron pattern  |
| 13  | notifications | nodemailer 10.6.1         | daily      | a reminder through the JSON transport        |
| 14  | backups       | fflate 0.8.3              | never      | a day's rentals gzipped                      |
| 15  | catalog       | graphql 17.1.0            | never      | the bike models through a GraphQL schema     |
| 16  | events        | kafkajs 2.2.4             | never      | a producer made, never connected             |
| 17  | admin         | exceljs 4.4.0             | weekly     | the bikes as an xlsx file in memory          |
| 18  | ledger        | pg 8.23.1                 | never      | a name as an SQL literal; no connection      |
| 19  | live          | ws 8.23.0                 | never      | a WebSocket server without a port            |
| 20  | inventory     | dataloader 2.2.3          | never      | the stock of three branches in one batch     |

`GET /ping` answers on every side without touching an area.

| Row                                                               | Where                           | How the areas load                                                                                                                                                                                                                                        |
| ----------------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo, eager controllers                                          | `leyyo/`, `dist/eager-main.js`  | the twenty controllers (`src/eager/`) are imported at start, each injecting its service; served under `/eager/...` (nvl-76)                                                                                                                               |
| Leyyo, `@Lazy()` controllers                                      | `leyyo/`, `dist/main.js`        | each controller (`src/records/`) is marked `@Lazy()`, mounted from `src/leyyo/gen/lazy.ts` (`leyyo extract`) and imported with its service and package by its first request (common-1475)                                                                 |
| Leyyo, units (`lazyEntry`)                                        | `leyyo/`, `dist/units-main.js`  | the controllers are imported at start; each service is a unit, taken through `lazyEntry` (common-1462) on the first call; served under `/units/...`                                                                                                       |
| Leyyo, `@Lazy()`, reports and admin `@Isolated()`                 | `leyyo/`, `dist/main.js`        | the process of the `@Lazy()` row; reports and admin are called on `/isolated/reports` and `/isolated/admin`, whose controllers run `ReportsTask` and `AdminTask` (`@Isolated()`, common-1463) through `isolated.entry`: every call is a worker of its own |
| NestJS, eager modules                                             | `nest/`, `dist/eager-main.js`   | one module per area, imported by the application module                                                                                                                                                                                                   |
| NestJS, `LazyModuleLoader`                                        | `nest/`, `dist/lazy-main.js`    | the controllers sit in the application module and load their area's module with `LazyModuleLoader`                                                                                                                                                        |
| NestJS, `LazyModuleLoader`, reports and admin in `worker_threads` | `nest/`, `dist/worker-main.js`  | the lazy row, except that reports and admin run in a `worker_threads` worker per call, written by hand (`src/workers/worker-runner.ts`, `*.worker.ts`): NestJS has nothing of its own for it                                                              |
| NestJS, `LazyModuleLoader`, reports and admin in Piscina          | `nest/`, `dist/piscina-main.js` | the lazy row, except that reports and admin run in a Piscina 5.4.0 pool (`src/workers/*.task.ts`), `minThreads: 0`, `maxThreads: 1`, the default `idleTimeout` (an idle thread ends at once)                                                              |

The Leyyo rows are one package; `leyyo extract` reads a package as one application and reports a lazy
controller and another on the same route as a conflict, so the eager and the unit rows are served
under `/eager` and `/units` (see `workspaces/lazy`). The isolated controllers are lazy too, so
every process of `dist/main.js` mounts their two routes from the records and imports nothing for
them until they are called.

Piscina's defaults would keep `os.availableParallelism()` threads (14 on this machine) from the
start, each importing its task file; `minThreads: 0` is what lets a rare call give its thread back.

## The jobs

| Job           | Pattern        | Service (package)          |
| ------------- | -------------- | -------------------------- |
| reminders     | `*/10 * * * *` | notifications (nodemailer) |
| payouts       | `0 * * * *`    | billing (stripe)           |
| daily-report  | `0 2 * * *`    | reports (pdfkit)           |
| weekly-export | `0 3 * * 1`    | admin (exceljs)            |

| Row                                                | Where                                  | How the job loads its service                                                                                                                                                                      |
| -------------------------------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo, job imports its service                     | `leyyo/`, `dist/jobs-plain-main.js`    | `@Scheduler` of `@leyyo/scheduler`, the service and its package imported at the top                                                                                                                |
| Leyyo, job takes a unit through `lazyEntry`        | `leyyo/`, `dist/jobs-main.js`          | the class is imported at start (its decorator must run), so it stays light and takes its service from a unit through `lazyEntry` (common-1462; `catalog.resolve` before)                           |
| Leyyo, `scheduler.lazy`                            | `leyyo/`, `dist/jobs-lazy-main.js`     | the job's file is the entry of a unit and `scheduler.lazy(fqn, { pattern })` its declaration (it rests on `lazyHost` of `@leyyo/core`); imported by the first run                                  |
| Leyyo, `@Lazy()` jobs                              | `leyyo/`, `dist/jobs-records-main.js`  | `@Fqn @Lazy() @Scheduler({ pattern })` on the class; `leyyo extract` writes the options into `src/leyyo/gen/lazy.ts`, the scheduler times the job from there and imports its file on the first run |
| Leyyo, `@Lazy()`, weekly export `@Isolated()`      | `leyyo/`, `dist/jobs-isolated-main.js` | the three other jobs as in the row above; the weekly export is `@Lazy() @Isolated()`: every run is a worker that imports the job, its service and exceljs                                          |
| NestJS, `@Cron` with the service imported          | `nest/`, `dist/jobs-eager-main.js`     | `@nestjs/schedule` as documented: `@Cron` on a provider method, the service injected                                                                                                               |
| NestJS, `@Cron` with `LazyModuleLoader`            | `nest/`, `dist/jobs-lazy-main.js`      | the `@Cron` method loads its area's module through `LazyModuleLoader`                                                                                                                              |
| NestJS, `@Cron`, weekly export in `worker_threads` | `nest/`, `dist/jobs-worker-main.js`    | the three other jobs as in the row above; the weekly export runs in a hand-written `worker_threads` worker per run                                                                                 |
| NestJS, `@Cron`, weekly export in Piscina          | `nest/`, `dist/jobs-piscina-main.js`   | the three other jobs as in the row above; the weekly export runs in a Piscina pool (`minThreads: 0`)                                                                                               |

The two `@Lazy()` job processes import the same `src/leyyo/gen/lazy.ts`, so each times five jobs (the
four and the other weekly export) and runs four; the fifth is mounted from its record and never
imported (nvl-t85). They also mount the 22 lazy controller routes of the records, without importing them.

## Run it

```sh
node workspaces/lazy-curve/commands/curve.cjs                       # builds, 20 runs per row and pass
node workspaces/lazy-curve/commands/curve.cjs --runs 10 --no-build
node workspaces/lazy-curve/commands/curve.cjs --only steps          # or week, jobs, isolated
node workspaces/lazy-curve/commands/curve.cjs --no-build --timing-only --only steps,jobs,isolated --suffix quiet
node workspaces/lazy-curve/commands/curve.cjs --no-build --rss --runs 10 --suffix linux-glibc   # in Docker, see "RSS on Linux"
npm test -w @leyyo/vs-nest-lazy-curve                         # nvl-t69 to nvl-t74, nvl-t81 to nvl-t87
```

It prints Markdown tables, with the comparisons of eager against eager, lazy against lazy and a
worker against a worker, and writes every run, every step and every simulated hour to
`results/curve-<date>.json` (kept in the repository: `results/curve-2026-12-28.json` holds the runs of "Results", `results/curve-2026-12-12.json` those of "The run of 2026-12-12", `results/curve-2026-12-27.json` those of "Measured again alone", `results/curve-2026-12-02.json` and `results/curve-2026-12-02-quiet.json` the
runs of 2026-12-02 and the timings of "Busy against quiet machine";
`node workspaces/lazy/commands/busy-quiet.cjs` prints both side by side). It needs the Node.js of `.nvmrc` and the root `npm install`.

## Method

The method of nvl-9 (`workspaces/lazy/README.md`): the built output (`tsc`, ES modules as
`nest new` 12 generates them) started as `node dist/....js` with `NODE_ENV=production`, a fresh
process per run, the rows alternating, one start per row before the runs not counted; the
modules, the heap and the RSS read by the same preload, `workspaces/lazy/commands/measure.cjs`
(`module.registerHooks`, `heapUsed` after `gc()`, `rss`), on every side; the comparisons as there:
(Nest − Leyyo) / Nest of the medians, positive when Leyyo is lower, "equal" where the min–max
ranges overlap. The modules and the heap are those of the main thread; the RSS is the whole
process's, the memory of its workers included.

1. **The step curve.** After the first 200 of `/ping`, the areas 1 to 20 are called in turn, once
   each. A first pass with nothing preloaded times each request (a new connection per request); a
   second pass with `measure.cjs` preloaded reads the modules and the heap after each step.
2. **A week of the areas.** Each area gets its frequency: per minute (rentals, coupons, billing),
   hourly at :30, daily at 09:00, weekly on Monday at 03:00 (admin), or never. `measure.cjs` is
   preloaded; the modules and the heap are read at the start and at every simulated hour (169
   points), and the weekly call is timed. Requests go over one kept-alive connection.
3. **A week of the jobs.** The four jobs run at the times of their patterns. A first pass with
   nothing preloaded times the start and the first run of each job; a second pass with
   `measure.cjs` preloaded reads the modules and the heap at every simulated hour.

4. **The heavy calls** (`--only isolated`). On the rows that run reports and admin on the main
   thread (`@Lazy()`, `LazyModuleLoader`) and on those that run them in a worker per call
   (`@Isolated()`, `worker_threads`, Piscina), a fresh process with `measure.cjs` preloaded calls
   one of the two areas five times. Before the first call it reads the modules, the heap and the
   RSS; during the first call it samples the RSS and the heap every 2 ms (the peak); then it reads
   them right after the call, one second later, and one second after the fifth call. The time of
   each call is the request's, so on the worker rows it is the start of the worker and its imports
   plus the work.

**The compressed clock.** A simulated minute is the requests and the job runs due in it, sent one
after the other without waiting; no real time passes between them, so a week of 31,000 requests
takes a few seconds. The week starts on Wednesday 2026-11-25 00:00 UTC, so the weekly call and the
weekly job fall on hour 123. The jobs are driven, not timed by a library: Leyyo attaches
`ManualSchedulerProvider` of `@leyyo/scheduler/testing`, which times nothing, and runs each due job
with `scheduler.runDue(Job, at)`, its runs kept in the memory store with a stated reason (see "Not
measured"); NestJS stops the real timers of `@nestjs/schedule` after the
start and runs each due job with `fireOnTick()` of its `CronJob` (`waitForCompletion: true` on
every `@Cron`, so the call waits for the run). Both go through `src/clock.ts`, an IPC listener that
is only active under a parent with an IPC channel; its time of a run is taken inside the process.

## Results (2026-12-29)

Node.js 24.22.1, macOS arm64, Apple M3 Max; ES modules; `@leyyo/core` 2.0.323, `@leyyo/server`
2.0.172, `@leyyo/scheduler` 2.0.80; `@nestjs/core` 12.7.6 on Express, `@nestjs/schedule` 12.0.5
(cron 4.4.0), Piscina 5.4.0; 20 fresh processes per row and pass; median (min–max), a single value
when every run gave the same. Every run, step and simulated hour: `results/curve-2026-12-28.json`
(the date of the file is UTC; the full tables, as `commands/curve.cjs` prints them, can be rebuilt
from it). The run took from 02:33 to 03:03 local time. The load average was 3.01 at its start (6.18
over the five minutes before) and 2.86 at its end, on 16 cores. The start of Leyyo's eager row
includes its warm-up ("Measured again alone (2026-12-27)"). The earlier runs are in "The run of
2026-12-12" and "Measured again alone (2026-12-27)".

### The step curve

Modules (main thread), the area packages loaded, the heap after `gc()` (main thread) and the RSS
(the process).

| Row                                                 | Start: first 200 | Start: modules, heap, RSS | Step 5         | Step 10        | Step 20                | Steps 1–20, sum  | Start plus steps 1–20 |
| --------------------------------------------------- | ---------------- | ------------------------- | -------------- | -------------- | ---------------------- | ---------------- | --------------------- |
| Leyyo, eager controllers                            | 427 ms (413–456) | 1,952, 48.7 MB, 183 MB    | 1,952, 49.1 MB | 1,954, 49.7 MB | 1,954, 50.8 MB, 191 MB | 38 ms (36–51)    | 465 ms (451–500)      |
| Leyyo, `@Lazy()` controllers                        | 147 ms (141–220) | 178, 19.4 MB, 112 MB      | 556, 26.6 MB   | 815, 33.8 MB   | 1,955, 51.3 MB, 177 MB | 331 ms (321–386) | 480 ms (465–574)      |
| Leyyo, units (`lazyEntry`)                          | 158 ms (152–179) | 198, 20.4 MB, 115 MB      | 571, 27.1 MB   | 825, 34.0 MB   | 1,955, 51.2 MB, 176 MB | 319 ms (306–363) | 478 ms (460–529)      |
| Leyyo, `@Lazy()`, reports and admin `@Isolated()`   | 145 ms (140–156) | 178, 19.2 MB, 112 MB      | 556, 26.4 MB   | 763, 30.1 MB   | 1,231, 39.2 MB, 191 MB | 451 ms (441–486) | 597 ms (586–634)      |
| NestJS, eager modules                               | 447 ms (439–477) | 2,582, 47.0 MB, 187 MB    | 2,582, 47.2 MB | 2,584, 48.0 MB | 2,584, 49.1 MB, 197 MB | 41 ms (37–46)    | 489 ms (480–522)      |
| NestJS, `LazyModuleLoader`                          | 201 ms (191–233) | 869, 19.3 MB, 114 MB      | 1,247, 25.9 MB | 1,506, 32.8 MB | 2,604, 49.7 MB, 171 MB | 306 ms (297–336) | 508 ms (493–563)      |
| NestJS, lazy, reports and admin in `worker_threads` | 205 ms (194–221) | 870, 19.3 MB, 115 MB      | 1,248, 25.9 MB | 1,454, 29.1 MB | 1,921, 37.7 MB, 186 MB | 448 ms (436–532) | 652 ms (630–753)      |
| NestJS, lazy, reports and admin in Piscina          | 202 ms (194–221) | 884, 19.6 MB, 117 MB      | 1,262, 26.2 MB | 1,468, 29.3 MB | 1,935, 38.0 MB, 188 MB | 462 ms (446–494) | 668 ms (648–710)      |

### A week of the areas

Calls in the week: rentals, coupons and billing 10,080 each; contacts, signup, reviews and
settings 168 each; profiles, reports, config and notifications 7 each; admin 1; the other eight
never. Modules, heap after `gc()` and RSS at the simulated time; "5 days 2 h" is the last point
before the weekly call of hour 123.

| Row                                                 | 0 h                    | 1 day                  | 5 days 2 h             | 1 week                 | The weekly call (admin) |
| --------------------------------------------------- | ---------------------- | ---------------------- | ---------------------- | ---------------------- | ----------------------- |
| Leyyo, eager controllers                            | 1,952, 48.6 MB, 183 MB | 1,954, 51.0 MB, 197 MB | 1,954, 51.4 MB, 209 MB | 1,954, 52.0 MB, 212 MB | 11.2 ms (10.8–12.2)     |
| Leyyo, `@Lazy()` controllers                        | 178, 19.5 MB, 112 MB   | 856, 36.7 MB, 164 MB   | 856, 37.1 MB, 175 MB   | 1,529, 45.8 MB, 200 MB | 113.0 ms (98.0–131.2)   |
| Leyyo, units (`lazyEntry`)                          | 198, 20.4 MB, 115 MB   | 865, 36.8 MB, 164 MB   | 865, 37.2 MB, 175 MB   | 1,537, 45.9 MB, 198 MB | 109.5 ms (102.6–121.7)  |
| Leyyo, `@Lazy()`, reports and admin `@Isolated()`   | 178, 19.4 MB, 111 MB   | 804, 33.1 MB, 183 MB   | 804, 33.6 MB, 221 MB   | 805, 33.8 MB, 255 MB   | 175.8 ms (165.1–210.2)  |
| NestJS, eager modules                               | 2,582, 47.0 MB, 188 MB | 2,584, 49.1 MB, 197 MB | 2,584, 49.4 MB, 225 MB | 2,584, 50.1 MB, 230 MB | 11.1 ms (11.0–13.2)     |
| NestJS, `LazyModuleLoader`                          | 869, 19.3 MB, 115 MB   | 1,547, 35.3 MB, 152 MB | 1,547, 35.8 MB, 177 MB | 2,178, 44.2 MB, 202 MB | 103.1 ms (99.4–141.8)   |
| NestJS, lazy, reports and admin in `worker_threads` | 870, 19.3 MB, 114 MB   | 1,495, 31.7 MB, 172 MB | 1,495, 32.1 MB, 229 MB | 1,495, 32.1 MB, 243 MB | 189.9 ms (187.9–203.4)  |
| NestJS, lazy, reports and admin in Piscina          | 884, 19.6 MB, 116 MB   | 1,509, 32.0 MB, 176 MB | 1,509, 32.4 MB, 221 MB | 1,509, 32.5 MB, 235 MB | 201.4 ms (181.5–228.5)  |

The weekly call is timed with `measure.cjs` preloaded, on one kept-alive connection after the
compressed-clock requests of five days.

### A week of the jobs

Runs in the week: reminders 1,008, payouts 168, daily-report 7, weekly-export 1 (hour 123).

| Row                                                | 0 h                    | 1 day                  | 1 week                 | First 200 of `/ping` | First run: reminders | payouts             | daily-report        | weekly-export          |
| -------------------------------------------------- | ---------------------- | ---------------------- | ---------------------- | -------------------- | -------------------- | ------------------- | ------------------- | ---------------------- |
| Leyyo, job imports its service                     | 1,219, 36.4 MB, 155 MB | 1,221, 38.1 MB, 158 MB | 1,221, 39.4 MB, 170 MB | 314 ms (307–347)     | 4.1 ms (4.0–5.1)     | 1.7 ms (1.6–2.1)    | 3.9 ms (3.8–5.0)    | 10.6 ms (10.5–13.2)    |
| Leyyo, job takes a unit through `lazyEntry`        | 238, 20.4 MB, 116 MB   | 550, 30.3 MB, 141 MB   | 1,222, 39.5 MB, 170 MB | 161 ms (157–188)     | 15.3 ms (15.0–16.9)  | 29.9 ms (29.3–31.7) | 26.6 ms (25.5–28.8) | 104.5 ms (101.6–127.3) |
| Leyyo, `scheduler.lazy`                            | 234, 20.3 MB, 116 MB   | 549, 30.2 MB, 141 MB   | 1,222, 39.5 MB, 171 MB | 158 ms (155–179)     | 16.0 ms (15.8–18.2)  | 30.3 ms (29.4–38.4) | 27.3 ms (26.9–33.5) | 103.0 ms (100.6–124.2) |
| Leyyo, `@Lazy()` jobs                              | 234, 20.6 MB, 117 MB   | 549, 30.5 MB, 144 MB   | 1,222, 39.8 MB, 174 MB | 160 ms (156–175)     | 16.1 ms (15.9–23.3)  | 30.3 ms (29.9–35.9) | 27.3 ms (27.0–34.2) | 103.4 ms (100.4–112.0) |
| Leyyo, `@Lazy()`, weekly export `@Isolated()`      | 234, 20.6 MB, 116 MB   | 549, 30.5 MB, 142 MB   | 549, 31.3 MB, 190 MB   | 158 ms (156–169)     | 16.2 ms (15.8–21.4)  | 30.4 ms (29.5–37.5) | 27.2 ms (26.9–32.4) | 175.9 ms (173.9–203.5) |
| NestJS, `@Cron` with the service imported          | 1,816, 36.0 MB, 155 MB | 1,818, 36.7 MB, 157 MB | 1,818, 37.5 MB, 168 MB | 365 ms (356–400)     | 4.4 ms (2.5–5.2)     | 0.0 ms              | 3.7 ms (3.6–4.6)    | 10.4 ms (10.3–21.4)    |
| NestJS, `@Cron` with `LazyModuleLoader`            | 876, 20.2 MB, 118 MB   | 1,191, 29.2 MB, 133 MB | 1,822, 37.9 MB, 163 MB | 218 ms (212–243)     | 13.4 ms (13.1–16.3)  | 29.2 ms (27.8–34.8) | 25.9 ms (25.3–31.2) | 101.1 ms (98.5–117.9)  |
| NestJS, `@Cron`, weekly export in `worker_threads` | 877, 20.3 MB, 118 MB   | 1,192, 29.3 MB, 133 MB | 1,192, 29.7 MB, 178 MB | 218 ms (213–239)     | 13.3 ms (13.1–15.8)  | 28.5 ms (27.2–32.1) | 25.6 ms (25.3–29.5) | 175.2 ms (170.9–185.9) |
| NestJS, `@Cron`, weekly export in Piscina          | 891, 20.5 MB, 119 MB   | 1,206, 29.5 MB, 134 MB | 1,206, 30.0 MB, 181 MB | 220 ms (216–255)     | 13.4 ms (13.0–15.8)  | 28.6 ms (27.7–31.0) | 25.6 ms (25.4–27.6) | 183.1 ms (178.9–190.4) |

The payouts job is synchronous (Stripe's client is made, no call leaves the process); NestJS's
`fireOnTick` returns at once for it, Leyyo's run still writes its run records.

### The heavy calls, on the main thread and in a worker

Five calls in a fresh process: the first, then four more. Heap: the main thread's, before the
first call, at its peak during it, right after it (after `gc()`) and one second later. RSS: the
process's, the same points and one second after the fifth call. Medians; the ranges are in the file.

| Row                                      | Area    | First call             | Calls 2–5              | Main-thread modules | Heap before → peak → after → 1 s | RSS before → peak → after → 1 s → after call 5 |
| ---------------------------------------- | ------- | ---------------------- | ---------------------- | ------------------- | -------------------------------- | ---------------------------------------------- |
| Leyyo, `@Lazy()` (main thread)           | admin   | 111.5 ms (106.7–126.4) | 6.0 ms (3.5–16.4)      | 178 → 851           | 19.2 → 36.0 → 28.2 → 28.1 MB     | 113 → 139 → 139 → 140 → 151 MB                 |
| Leyyo, `@Isolated()`                     | admin   | 188.1 ms (181.0–223.8) | 166.0 ms (158.8–200.0) | 178 → 179           | 19.2 → 23.4 → 19.6 → 19.6 MB     | 111 → 163 → 163 → 155 → 170 MB                 |
| NestJS, `LazyModuleLoader` (main thread) | admin   | 102.8 ms (96.3–121.8)  | 5.9 ms (3.7–14.1)      | 869 → 1,500         | 19.3 → 37.0 → 27.8 → 27.7 MB     | 115 → 138 → 139 → 139 → 151 MB                 |
| NestJS, `worker_threads`                 | admin   | 201.2 ms (195.1–233.7) | 185.6 ms (169.3–223.1) | 870 → 870           | 19.3 → 19.9 → 19.4 → 19.4 MB     | 115 → 163 → 158 → 159 → 177 MB                 |
| NestJS, Piscina                          | admin   | 208.1 ms (200.6–249.3) | 186.5 ms (2.6–225.3)   | 884 → 884           | 19.5 → 20.2 → 19.7 → 19.7 MB     | 117 → 167 → 164 → 162 → 180 MB                 |
| Leyyo, `@Lazy()` (main thread)           | reports | 27.5 ms (26.1–34.2)    | 1.5 ms (0.7–4.0)       | 178 → 231           | 19.2 → 30.6 → 23.3 → 23.3 MB     | 112 → 119 → 120 → 121 → 121 MB                 |
| Leyyo, `@Isolated()`                     | reports | 101.2 ms (99.1–115.7)  | 83.3 ms (78.7–110.5)   | 178 → 179           | 19.2 → 23.4 → 19.6 → 19.6 MB     | 112 → 153 → 153 → 145 → 164 MB                 |
| NestJS, `LazyModuleLoader` (main thread) | reports | 26.0 ms (24.3–31.0)    | 1.5 ms (0.7–4.2)       | 869 → 922           | 19.3 → 27.8 → 23.3 → 23.3 MB     | 115 → 121 → 122 → 123 → 123 MB                 |
| NestJS, `worker_threads`                 | reports | 119.9 ms (112.3–147.7) | 102.3 ms (91.8–142.3)  | 870 → 870           | 19.3 → 19.8 → 19.4 → 19.4 MB     | 114 → 151 → 146 → 146 → 159 MB                 |
| NestJS, Piscina                          | reports | 120.1 ms (119.0–130.7) | 100.6 ms (0.8–143.2)   | 884 → 884           | 19.6 → 20.1 → 19.7 → 19.7 MB     | 117 → 154 → 153 → 149 → 163 MB                 |

The low ends of Piscina's calls 2–5 (2.6 and 0.8 ms) are calls that found the previous thread
still alive: an idle thread ends "at once", but not before a call that follows right after.

### Like with like

(Nest − Leyyo) / Nest of the medians, positive when Leyyo is lower; "equal" where the min–max
ranges overlap. Every pair and measure is in `results/curve-2026-12-28.json` (`comparisons`).

| Part, measure                | Eager: Leyyo / NestJS   | Lazy: `@Lazy()` / `LazyModuleLoader` | Lazy: units / `LazyModuleLoader` | Worker: `@Isolated()` / `worker_threads` | Worker: `@Isolated()` / Piscina |
| ---------------------------- | ----------------------- | ------------------------------------ | -------------------------------- | ---------------------------------------- | ------------------------------- |
| Areas: first 200             | equal (+4%, −4 to +13)  | equal (+27%, −15 to +40)             | +21% (+7 to +35)                 | +29% (+20 to +37)                        | +28% (+20 to +37)               |
| Areas: modules at start      | +24%                    | +80%                                 | +77%                             | +80%                                     | +80%                            |
| Areas: heap at start         | −4% (−4 to −3)          | equal (−0%, −1 to +1)                | −5% (−6 to −5)                   | equal (+1%, −1 to +1)                    | equal (+2%, +0 to +2)           |
| Areas: RSS at start          | equal (+2%, −3 to +7)   | equal (+2%, −6 to +8)                | equal (−1%, −9 to +6)            | equal (+2%, −5 to +7)                    | equal (+4%, −3 to +10)          |
| Areas: modules at step 20    | +24%                    | +25%                                 | +25%                             | +36%                                     | +36%                            |
| Areas: heap at step 20       | −3%                     | −3% (−4 to −3)                       | −3%                              | −4% (−5 to −4)                           | −3% (−4 to −3)                  |
| Areas: RSS at step 20        | equal (+3%, −3 to +10)  | equal (−4%, −10 to +3)               | equal (−3%, −12 to +4)           | equal (−2%, −11 to +3)                   | equal (−1%, −10 to +5)          |
| Areas: steps 1–20, sum       | equal (+6%, −38 to +20) | equal (−8%, −30 to +4)               | equal (−4%, −22 to +9)           | equal (−1%, −11 to +17)                  | equal (+2%, −9 to +11)          |
| Areas: start plus steps 1–20 | equal (+5%, −4 to +14)  | equal (+6%, −16 to +17)              | equal (+6%, −7 to +18)           | equal (+8%, −1 to +22)                   | +11% (+2 to +18)                |
| Week: modules, 1 h           | +24%                    | +51%                                 | +50%                             | +51%                                     | +52%                            |
| Week: heap, 1 h              | −4% (−4 to −3)          | −3% (−3 to −2)                       | −4%                              | −2% (−3 to −2)                           | −1% (−2 to −1)                  |
| Week: RSS, 1 h               | equal (+3%, −5 to +10)  | equal (−6%, −10 to +1)               | −8% (−15 to −2)                  | equal (−6%, −10 to +1)                   | equal (−4%, −9 to +4)           |
| Week: modules, 1 day         | +24%                    | +45%                                 | +44%                             | +46%                                     | +47%                            |
| Week: heap, 1 day            | −4%                     | −4% (−4 to −3)                       | −4%                              | −4% (−5 to −4)                           | −4% (−4 to −3)                  |
| Week: RSS, 1 day             | equal (−0%, −7 to +7)   | equal (−8%, −18 to −0)               | equal (−8%, −16 to +0)           | equal (−6%, −16 to +1)                   | equal (−4%, −15 to +3)          |
| Week: modules, 5 days 2 h    | +24%                    | +45%                                 | +44%                             | +46%                                     | +47%                            |
| Week: heap, 5 days 2 h       | −4%                     | −4% (−4 to −3)                       | −4%                              | −5% (−5 to −4)                           | −4% (−4 to −3)                  |
| Week: RSS, 5 days 2 h        | +7% (+2 to +10)         | equal (+1%, −6 to +5)                | equal (+1%, −5 to +5)            | equal (+4%, −12 to +10)                  | equal (+0%, −13 to +11)         |
| Week: modules, 1 week        | +24%                    | +30%                                 | +29%                             | +46%                                     | +47%                            |
| Week: heap, 1 week           | −4%                     | −4% (−4 to −3)                       | −4%                              | −5% (−6 to −5)                           | −4%                             |
| Week: RSS, 1 week            | +8% (+5 to +10)         | equal (+1%, −1 to +5)                | equal (+2%, −1 to +4)            | equal (−5%, −16 to +8)                   | equal (−8%, −16 to +8)          |
| Week: the weekly call        | equal (−0%, −11 to +18) | equal (−10%, −32 to +31)             | equal (−6%, −22 to +28)          | equal (+7%, −12 to +19)                  | equal (+13%, −16 to +28)        |

| Part, measure                    | Eager: Leyyo / NestJS             | Lazy: `@Lazy()` / `LazyModuleLoader` | Lazy: `scheduler.lazy` / `LazyModuleLoader` | Lazy: `lazyEntry` / `LazyModuleLoader` | Worker: `@Isolated()` / `worker_threads` | Worker: `@Isolated()` / Piscina |
| -------------------------------- | --------------------------------- | ------------------------------------ | ------------------------------------------- | -------------------------------------- | ---------------------------------------- | ------------------------------- |
| Jobs: first 200                  | +14% (+3 to +23)                  | +27% (+17 to +36)                    | +27% (+15 to +37)                           | +26% (+11 to +35)                      | +27% (+21 to +35)                        | +28% (+22 to +39)               |
| Jobs: modules at start           | +33%                              | +73%                                 | +73%                                        | +73%                                   | +73%                                     | +74%                            |
| Jobs: heap at start              | −1% (−2 to −1)                    | −2% (−3 to −2)                       | equal (−0%, −2 to −0)                       | −1% (−2 to −1)                         | −2% (−3 to −1)                           | −1% (−2 to −0)                  |
| Jobs: RSS at start               | equal (−0%, −7 to +5)             | equal (+1%, −5 to +7)                | equal (+2%, −3 to +7)                       | equal (+2%, −4 to +7)                  | equal (+1%, −4 to +7)                    | equal (+3%, −8 to +8)           |
| Jobs: modules, 1 h               | +33%                              | +56%                                 | +56%                                        | +56%                                   | +56%                                     | +57%                            |
| Jobs: heap, 1 h                  | −2% (−4 to −2)                    | −3% (−5 to −3)                       | −2% (−4 to −2)                              | −3% (−4 to −2)                         | −3% (−4 to −3)                           | −2% (−3 to −2)                  |
| Jobs: RSS, 1 h                   | equal (−1%, −7 to +5)             | equal (−5%, −12 to +3)               | equal (−4%, −9 to +4)                       | equal (−6%, −11 to +3)                 | equal (−5%, −12 to +1)                   | equal (−3%, −10 to +3)          |
| Jobs: modules, 1 day             | +33%                              | +54%                                 | +54%                                        | +54%                                   | +54%                                     | +54%                            |
| Jobs: heap, 1 day                | −4%                               | −4% (−5 to −4)                       | −3% (−4 to −3)                              | −3% (−4 to −3)                         | −4% (−5 to −4)                           | −4% (−4 to −3)                  |
| Jobs: RSS, 1 day                 | equal (−1%, −8 to +6)             | equal (−8%, −14 to +1)               | equal (−7%, −13 to +1)                      | equal (−6%, −11 to +2)                 | −7% (−14 to −1)                          | equal (−5%, −13 to +1)          |
| Jobs: modules, 5 days 2 h        | +33%                              | +54%                                 | +54%                                        | +54%                                   | +54%                                     | +54%                            |
| Jobs: heap, 5 days 2 h           | −5% (−6 to −5)                    | −5% (−6 to −5)                       | −4% (−5 to −4)                              | −5%                                    | −5% (−6 to −5)                           | −5%                             |
| Jobs: RSS, 5 days 2 h            | equal (−2%, −10 to +5)            | −9% (−14 to −0)                      | equal (−7%, −15 to +1)                      | equal (−7%, −14 to +0)                 | −8% (−15 to −1)                          | equal (−7%, −15 to +1)          |
| Jobs: modules, 1 week            | +33%                              | +33%                                 | +33%                                        | +33%                                   | +54%                                     | +54%                            |
| Jobs: heap, 1 week               | −5% (−6 to −5)                    | −5% (−6 to −5)                       | −4% (−5 to −4)                              | −4% (−5 to −4)                         | −6% (−6 to −5)                           | −5% (−5 to −4)                  |
| Jobs: RSS, 1 week                | equal (−1%, −11 to +5)            | equal (−7%, −15 to +3)               | equal (−5%, −13 to +2)                      | equal (−4%, −16 to +1)                 | equal (−7%, −15 to −0)                   | equal (−5%, −16 to +1)          |
| Jobs: first run of reminders     | equal (+7%, −106 to +23)          | equal (−20%, −78 to +2)              | equal (−19%, −39 to +3)                     | equal (−14%, −29 to +8)                | equal (−22%, −63 to +0)                  | equal (−21%, −64 to +0)         |
| Jobs: first run of payouts       | NestJS lower (1.7 against 0.0 ms) | equal (−4%, −29 to +14)              | equal (−4%, −38 to +15)                     | equal (−2%, −14 to +16)                | equal (−7%, −38 to +8)                   | equal (−6%, −35 to +5)          |
| Jobs: first run of daily-report  | equal (−5%, −37 to +19)           | equal (−6%, −35 to +14)              | equal (−5%, −33 to +14)                     | equal (−3%, −14 to +18)                | equal (−6%, −28 to +9)                   | equal (−6%, −28 to +2)          |
| Jobs: first run of weekly-export | equal (−2%, −27 to +51)           | equal (−2%, −14 to +15)              | equal (−2%, −26 to +15)                     | equal (−3%, −29 to +14)                | equal (−0%, −19 to +6)                   | equal (+4%, −14 to +9)          |

| Heavy calls, measure        | Main thread: `@Lazy()` / `LazyModuleLoader`, admin | reports     | Worker: `@Isolated()` / `worker_threads`, admin | reports        | Worker: `@Isolated()` / Piscina, admin | reports          |
| --------------------------- | -------------------------------------------------- | ----------- | ----------------------------------------------- | -------------- | -------------------------------------- | ---------------- |
| First call                  | equal (−8%)                                        | equal (−6%) | equal (+7%)                                     | equal (+16%)   | equal (+10%)                           | +16% (+3 to +24) |
| Calls 2–5                   | equal (−2%)                                        | equal (+2%) | equal (+11%)                                    | equal (+19%)   | equal (+11%)                           | equal (+17%)     |
| Main modules after the call | +43%                                               | +75%        | +79%                                            | +79%           | +80%                                   | +80%             |
| Heap after the call         | −2% (−3 to −1)                                     | equal (−0%) | −1% (−2 to −1)                                  | −1% (−2 to −1) | equal (+1%)                            | equal (+1%)      |
| Peak RSS during the call    | equal (−0%)                                        | equal (+1%) | equal (+0%)                                     | equal (−1%)    | equal (+2%)                            | equal (+1%)      |
| RSS 1 s after the call      | equal (−0%)                                        | equal (+2%) | equal (+3%)                                     | equal (+1%)    | equal (+4%)                            | equal (+2%)      |
| RSS 1 s after call 5        | equal (+0%)                                        | equal (+2%) | equal (+4%)                                     | equal (−3%)    | equal (+5%)                            | equal (−1%)      |

### What the numbers say

- **The start is lower on Leyyo on every pair by the medians, beyond the ranges on nine of the
  eleven.** Beyond them: the areas on units (158 against 201 ms, 21%) and on both worker pairs (145
  against 205 and 202 ms, 29% and 28%), and all six job pairs (eager 314 against 365 ms, 14%; the
  others 158 to 161 against 218 to 220 ms, 26% to 28%). Equal: the eager areas (427 against 447 ms,
  4%; beyond the ranges on 2026-12-27) and the areas on `@Lazy()` (147 against 201 ms, 27%), whose
  range reaches 220 ms.
- **Heap: NestJS is lower at almost every point, by 1% to 6%.** Of the 71 heap comparisons in the file, NestJS is lower beyond the ranges in 64 and the other 7 are equal; Leyyo is lower in none. The gap is 0.1 to 1.9 MB: at the start of the eager areas 47.0 against 48.7 MB, after a week of them
  50.1 against 52.0 MB, after a week of the lazy areas 44.2 against 45.8 MB, after a week of the jobs
  37.5 against 39.4 MB eager and 37.9 against 39.5 to 39.8 MB lazy. On 2026-12-12 it was the other way
  round, Leyyo lower by 4% to 12% at the start. Since then Leyyo's heap at the start grew by 1.9 to 3.8
  MB and NestJS's by 0.1 to 0.2 MB. What in Leyyo's packages holds it was not measured.
- **Modules: Leyyo loads fewer on every pair**, 24% on the eager areas, 77% to 80% at the start of the
  lazy and worker ones, 25% once all twenty areas are loaded. Fewer modules no longer mean less heap.
- **Where NestJS is ahead beyond the ranges besides the heap:** the first payouts run on the eager rows
  (0.0 against 1.7 ms: Leyyo's run builds the service and writes its run records), and four RSS points:
  the areas on units after an hour (133 against 144 MB, 8%), `@Lazy()` jobs before the weekly export
  (136 against 148 MB, 9%), and the isolated jobs against `worker_threads` after a day (133 against 142
  MB, 7%) and before the weekly export (135 against 145 MB, 8%).
- **Where Leyyo is ahead beyond the ranges besides the start and the modules:** the RSS of the eager
  areas before and after the weekly call (209 against 225 MB, 7%; 212 against 230 MB, 8%), the first
  report in a worker against Piscina (101.2 against 120.1 ms, 16%) and the start plus the twenty first
  calls against Piscina (597 against 668 ms, 11%).
- **The first calls are equal.** The sum of the twenty on the eager rows is 38 against 41 ms, on the lazy
  rows 331 (`@Lazy()`) and 319 ms (units) against 306 ms, in the worker rows 451 against 448 and 462 ms.
  The start plus the twenty first calls of the eager rows is equal too, 465 against 489 ms; it was apart
  on 2026-12-27.
- **The first runs of the jobs are equal on every pair but payouts on the eager rows**, with NestJS's
  median lower almost everywhere: reminders 13.3 to 13.4 against 15.3 to 16.2 ms, payouts 28.5 to 29.2
  against 29.9 to 30.4 ms, daily-report 25.6 to 25.9 against 26.6 to 27.3 ms on the lazy and worker
  pairs. On the two worker pairs the reminders ranges only just meet (15.8 ms on both sides); they were
  apart on 2026-12-12 and 2026-12-27.
- **Calls in a worker are equal, with Leyyo's median lower**, but for the first report against Piscina
  above: admin first 188.1 against 201.2 and 208.1 ms, then 166.0 against 185.6 and 186.5 ms; reports
  then 83.3 against 102.3 and 100.6 ms.
- **On the main thread the heavy calls and the weekly call are equal, with NestJS's median lower**: admin
  102.8 against 111.5 ms, reports 26.0 against 27.5 ms, the weekly call 103.1 against 113.0 ms on
  `@Lazy()` and 109.5 ms on units.
- **RSS is equal at the other points.** It follows what the process touched, both frameworks alike.
- **Lazy against eager on one side** (not a headline): Leyyo's `@Lazy()` row starts with 178 modules and
  19.4 MB against 1,952 and 48.7 MB eager, NestJS's lazy row with 869 and 19.3 MB against 2,582 and 47.0
  MB; once all twenty areas are called both lazy rows hold what the eager ones hold (1,955 against 1,954
  on Leyyo, 2,604 against 2,584 on NestJS).

### Does memory come back after a heavy call?

- **On the main thread, never** (`@Lazy()`, units, `lazyEntry`, `scheduler.lazy`, `@Lazy()` jobs,
  `LazyModuleLoader`): after a week the lazy rows hold what the eager ones hold of the areas they
  called; ExcelJS stays from hour 123 to the end (1,529 modules and 45.8 MB on Leyyo, 2,178 and 44.2 MB on NestJS; nvl-t69, nvl-t81, nvl-t71; jobs nvl-t72 to nvl-t74, nvl-t85). The core (`unit.ts`, a ready unit answers every later load at once) and
  NestJS's `LazyModuleLoader` (a loaded module returns its `ModuleRef`) both keep what they
  loaded, and Node.js's module cache keeps every imported file.
- **In a worker per call, the main thread gives it back, on both sides.** `@Isolated()` on Leyyo,
  a hand-written `worker_threads` worker and Piscina on NestJS all leave the main thread as it was:
  one module more on Leyyo (the file of the lazy controller that calls `isolated.entry`), none on
  NestJS; the heap after the call within 0.4 MB of the heap before it.
  Over the week, the isolated rows end at 805 modules and 33.8 MB (Leyyo) and 1,495 / 1,509 modules and 32.1 / 32.5 MB (NestJS), against 1,529 and 2,178 on their main-thread lazy rows:
  ExcelJS and PDFKit are never on the main thread (nvl-t83, nvl-t84).
- **The RSS comes back late, on both sides** (corrected 2026-12-02, see "RSS on Linux"). An
  isolated admin call adds to the process's RSS, against its level before the first call, 26–42 MB
  after the first call and 27–49 MB after five (Linux: medians of 10 processes, `@Isolated()`,
  `worker_threads` and Piscina, glibc and musl, 512 MB and 1 GB; the worker's own V8 isolate and
  its imports). On macOS (2026-12-29), read one second after the first admin call, it is about 45 MB and grows with the next calls (170 MB after five admin calls on Leyyo, 177 MB on `worker_threads`, 180 MB on Piscina, against 151 MB on both sides when the area is loaded once on the main thread). It
  falls back
  once the process is idle: 10–30 s after the last call on Linux and about 60 s on macOS, through
  V8's memory reducer. So a worker per call frees the main thread's heap and module cache at
  once, which keeps later GCs small, and the memory the pod is charged for once the process idles.
- **Why the week never fell.** In the week the isolated rows end with the highest RSS of the lazy
  rows (255 MB on Leyyo, 243 and 235 MB on NestJS, against 198 to 202 MB). `curve.cjs` sends the requests of every simulated
  minute one after the other and the next minute right after them, with no wait (the 31,000
  requests of the week take a few seconds), and reads the last point right after the last minute;
  the admin call of hour 123 is followed by 45 simulated hours of per-minute requests, about a
  quarter of those few seconds. The process is never idle for the 10–30 s (Linux) or about 60 s (macOS)
  after which the memory reducer gave the memory back above, so the week reads the worker's memory
  before it can come back. This follows from the script and from the `--no-memory-reducer` probe
  of "RSS on Linux"; a week with idle pauses was not run.
- **The cost per call:** every call pays the worker's start and its imports: admin about 166 ms on Leyyo and about 186 ms on NestJS's workers, reports 83 against 101 to 102 ms (calls 2–5, medians; equal by the ranges), against 6.0 and 1.5 ms on the main thread once loaded. Leyyo's
  worker imports the core (its container, config and context, as the README of `@leyyo/core`
  says: about 55 ms of the 70 ms of a trivial call); the hand-written worker imports nothing but
  the service, yet NestJS's worker rows are not faster. During an isolated call Leyyo's main heap rises by about 4 MB (to 23 MB), NestJS's by under 1 MB, and falls back after it.
- **What it takes to write.** Leyyo: `@Isolated()` on the class and `isolated.entry<T>(fqn, url)`
  at the caller (33 lines for admin, the task and its lazy controller), or `@Lazy() @Isolated()`
  on a job, nothing else (13 lines). NestJS has nothing of its own: the hand-written worker needs
  a runner (21 lines, shared), a worker file and a controller (34 lines for admin; 35 for the
  job); Piscina needs a task file and a pool with `minThreads: 0` (18 lines; 19 for the job), as
  its defaults keep a thread per core alive with the task's imports.

### RSS on Linux (2026-12-02)

On macOS the RSS read one second after an isolated call had not come back (above), so the heavy
calls ran again on Linux, in Docker with a memory limit, to see whether a pod gets the memory
back: the five rows of "The heavy calls" (the two main-thread rows as the baseline, `@Isolated()`,
the hand-written `worker_threads` worker and Piscina), five calls of an area in a fresh process,
10 processes per row, the rows alternating, `measure.cjs` preloaded (`gc()` before every read).
The memory is read before the first call, right after every call and 1, 10, 20, 30, 45 and 60 s
after the fifth: the RSS of the row's process, and the container's cgroup, `memory.current` (what a
Kubernetes limit counts: the row, the command that drives it, about 20 MB, and the page cache) and
its anonymous memory (`memory.stat`).

```sh
# from the repository root; the repository mounted read-only, its build (dist) as it is
docker run --rm --memory=512m -v "$PWD":/repo:ro \
  -v "$PWD/workspaces/lazy-curve/results":/repo/workspaces/lazy-curve/results \
  -w /repo node:26 node workspaces/lazy-curve/commands/curve.cjs --no-build --rss --runs 10 \
  --areas admin --settle 1,10,20,30,45,60 --suffix linux-glibc
```

- **Images:** `node:26` (Debian, glibc;
  `node@sha256:6d0ae40489ede3f88e546051a5cfb39e4f84390909f8966590da1956b37ad65c`) and
  `node:26-alpine` (musl;
  `node@sha256:0b8e30cad39525bc7475b098af04fae90f37a981945a51bc129288087ec9129f`), both Node.js
  26.14.0, linux arm64 (Docker Desktop 29.9.2 on the M3 Max, cgroup v2, 16 CPUs); each with
  `--memory=512m` and `--memory=1g`. The build of the macOS runs was used as it is: every package
  of these rows is plain JavaScript, so nothing was rebuilt in the container (`@leyyo/core` was
  2.0.141 by then).
- **Runs:** admin (exceljs) up to 60 s after the fifth call (parts `rss-512m-60s`, `rss-1g-60s`);
  before it, admin and reports (pdfkit) up to 10 s (parts `rss-512m`, `rss-1g`). Every run:
  `results/curve-2026-12-02-linux-glibc.json` and `results/curve-2026-12-02-linux-musl.json`. The
  four setups ran side by side, so the times of the calls are not used.

RSS of the row's process in MB, median (min–max) of 10 processes:

#### glibc (`node:26`), `--memory=512m`, admin

| Row                                      | RSS before  | after call 1  | after call 5  | 1 s           | 10 s          | 20 s          | 60 s          | `memory.current` before → call 5 → 60 s |
| ---------------------------------------- | ----------- | ------------- | ------------- | ------------- | ------------- | ------------- | ------------- | --------------------------------------- |
| Leyyo, `@Lazy()` (main thread)           | 96 (95–97)  | 108 (107–110) | 110 (109–112) | 110 (109–112) | 110 (109–112) | 109 (102–111) | 101 (100–103) | 77 (75–79) → 92 (91–95) → 78 (73–79)    |
| Leyyo, `@Isolated()`                     | 97 (96–97)  | 126 (125–127) | 135 (127–136) | 127 (127–129) | 127 (127–129) | 96 (96–99)    | 95 (94–98)    | 76 (69–79) → 116 (110–122) → 71 (66–74) |
| NestJS, `LazyModuleLoader` (main thread) | 98 (98–99)  | 111 (110–113) | 114 (113–116) | 114 (113–116) | 114 (113–116) | 107 (106–108) | 106 (105–106) | 82 (78–87) → 100 (95–104) → 83 (78–86)  |
| NestJS, `worker_threads`                 | 99 (97–100) | 129 (127–134) | 134 (131–138) | 133 (131–138) | 132 (104–138) | 101 (99–107)  | 100 (98–105)  | 82 (79–84) → 119 (114–124) → 76 (72–83) |
| NestJS, Piscina                          | 99 (98–100) | 130 (129–134) | 137 (132–141) | 135 (132–140) | 134 (132–140) | 103 (101–107) | 103 (99–106)  | 82 (79–84) → 122 (117–125) → 80 (76–81) |

#### glibc (`node:26`), `--memory=1g`, admin

| Row                                      | RSS before    | after call 1  | after call 5  | 1 s           | 10 s          | 20 s          | 60 s          | `memory.current` before → call 5 → 60 s |
| ---------------------------------------- | ------------- | ------------- | ------------- | ------------- | ------------- | ------------- | ------------- | --------------------------------------- |
| Leyyo, `@Lazy()` (main thread)           | 104 (103–105) | 116 (115–118) | 119 (117–119) | 119 (117–119) | 118 (117–119) | 118 (102–119) | 102 (100–104) | 83 (80–90) → 100 (94–106) → 76 (68–77)  |
| Leyyo, `@Isolated()`                     | 104 (104–106) | 145 (140–148) | 151 (150–153) | 143 (142–144) | 142 (142–144) | 97 (95–98)    | 95 (94–96)    | 82 (75–84) → 129 (122–133) → 68 (64–70) |
| NestJS, `LazyModuleLoader` (main thread) | 107 (105–107) | 119 (118–121) | 122 (120–123) | 121 (120–122) | 121 (120–122) | 106 (105–107) | 105 (103–106) | 88 (84–90) → 105 (100–111) → 79 (77–81) |
| NestJS, `worker_threads`                 | 107 (105–108) | 147 (145–152) | 155 (152–159) | 153 (148–155) | 153 (103–155) | 105 (101–106) | 104 (100–105) | 88 (85–97) → 138 (131–143) → 76 (72–80) |
| NestJS, Piscina                          | 107 (106–108) | 146 (144–151) | 157 (151–161) | 155 (150–157) | 154 (150–157) | 107 (103–109) | 107 (101–108) | 89 (85–91) → 140 (133–144) → 80 (74–88) |

#### musl (`node:26-alpine`), `--memory=512m`, admin

| Row                                      | RSS before    | after call 1  | after call 5  | 1 s           | 10 s          | 20 s          | 60 s          | `memory.current` before → call 5 → 60 s |
| ---------------------------------------- | ------------- | ------------- | ------------- | ------------- | ------------- | ------------- | ------------- | --------------------------------------- |
| Leyyo, `@Lazy()` (main thread)           | 103 (102–105) | 114 (113–116) | 114 (113–116) | 114 (112–115) | 114 (112–115) | 113 (106–115) | 105 (103–107) | 67 (63–71) → 82 (75–88) → 65 (60–67)    |
| Leyyo, `@Isolated()`                     | 103 (102–105) | 129 (128–140) | 138 (138–140) | 129 (129–131) | 129 (100–130) | 97 (97–99)    | 96 (95–97)    | 66 (59–70) → 106 (96–111) → 54 (48–61)  |
| NestJS, `LazyModuleLoader` (main thread) | 106 (105–108) | 117 (116–119) | 118 (116–119) | 117 (115–118) | 116 (109–117) | 109 (108–110) | 108 (107–108) | 71 (65–74) → 86 (79–91) → 66 (64–73)    |
| NestJS, `worker_threads`                 | 106 (106–107) | 133 (131–139) | 136 (133–143) | 133 (132–134) | 133 (132–133) | 101 (100–101) | 99 (99–100)   | 72 (65–76) → 106 (95–113) → 58 (55–66)  |
| NestJS, Piscina                          | 106 (106–107) | 133 (132–138) | 134 (133–141) | 133 (132–134) | 132 (120–133) | 101 (100–101) | 100 (99–100)  | 70 (65–77) → 106 (95–113) → 59 (56–63)  |

#### musl (`node:26-alpine`), `--memory=1g`, admin

| Row                                      | RSS before    | after call 1  | after call 5  | 1 s           | 10 s          | 20 s          | 60 s          | `memory.current` before → call 5 → 60 s |
| ---------------------------------------- | ------------- | ------------- | ------------- | ------------- | ------------- | ------------- | ------------- | --------------------------------------- |
| Leyyo, `@Lazy()` (main thread)           | 111 (110–112) | 122 (121–123) | 122 (121–123) | 122 (120–122) | 122 (120–122) | 121 (106–122) | 105 (104–106) | 76 (72–82) → 89 (81–100) → 66 (62–72)   |
| Leyyo, `@Isolated()`                     | 111 (110–111) | 153 (143–153) | 154 (152–155) | 145 (143–146) | 144 (114–146) | 97 (97–98)    | 96 (95–96)    | 74 (71–79) → 119 (115–125) → 54 (52–57) |
| NestJS, `LazyModuleLoader` (main thread) | 114 (113–114) | 125 (123–126) | 125 (124–126) | 125 (124–125) | 124 (123–125) | 109 (108–110) | 108 (107–109) | 81 (77–84) → 99 (91–103) → 70 (64–76)   |
| NestJS, `worker_threads`                 | 114 (113–116) | 154 (148–158) | 158 (150–160) | 149 (148–151) | 148 (137–151) | 101 (100–103) | 100 (99–101)  | 79 (75–84) → 124 (119–131) → 60 (55–66) |
| NestJS, Piscina                          | 114 (113–116) | 149 (148–156) | 149 (148–157) | 149 (148–151) | 149 (147–150) | 101 (100–102) | 100 (99–102)  | 82 (76–86) → 120 (113–129) → 61 (55–68) |

#### reports (pdfkit), all four setups, the first run (up to 10 s)

| Row                                      | glibc 512m: RSS before → call 5 → 10 s        | glibc 1g                                      | musl 512m                                     | musl 1g                                       |
| ---------------------------------------- | --------------------------------------------- | --------------------------------------------- | --------------------------------------------- | --------------------------------------------- |
| Leyyo, `@Lazy()` (main thread)           | 98 (97–99) → 104 (103–105) → 104 (103–105)    | 105 (105–106) → 111 (110–112) → 111 (110–112) | 104 (103–105) → 110 (109–111) → 110 (109–111) | 111 → 117 (116–117) → 117                     |
| Leyyo, `@Isolated()`                     | 98 (97–98) → 128 (121–129) → 121 (120–122)    | 106 (105–106) → 136 (130–139) → 129 (129–132) | 103 (103–105) → 133 (132–134) → 124 (98–125)  | 111 → 141 (140–141) → 132 (131–132)           |
| NestJS, `LazyModuleLoader` (main thread) | 100 (100–101) → 106 (105–107) → 106 (106–107) | 109 (108–109) → 115 (114–115) → 115 (114–115) | 107 (106–108) → 112 (111–114) → 112 (111–114) | 114 (113–115) → 120 (120–121) → 120 (120–121) |
| NestJS, `worker_threads`                 | 101 (100–102) → 125 (123–127) → 125 (123–127) | 109 (108–109) → 134 (133–135) → 134 (133–135) | 107 (106–109) → 127 (126–129) → 127 (125–128) | 114 (114–115) → 136 (135–136) → 135 (134–136) |
| NestJS, Piscina                          | 101 (100–102) → 130 (124–132) → 125 (124–127) | 109 (108–111) → 137 (135–140) → 135 (133–136) | 107 (106–109) → 131 (126–136) → 127 (125–128) | 115 (114–115) → 140 (136–144) → 136 (135–136) |

#### At 60 s: `@Isolated()` against the worker rows (admin)

The same rule as every other row: "equal" where the min–max ranges overlap, otherwise
(NestJS − Leyyo) / NestJS of the medians, positive when Leyyo is lower. MB, median (min–max;
p10–p90), Leyyo / NestJS; N = 10 processes per row.

| Setup      | Pair                             | RSS 60 s after call 5                      | Verdict                | `memory.current` 60 s after call 5    | Verdict                 |
| ---------- | -------------------------------- | ------------------------------------------ | ---------------------- | ------------------------------------- | ----------------------- |
| glibc 512m | `@Isolated()` / `worker_threads` | 95 (94–98; 94–96) / 100 (98–105; 98–103)   | equal (+5%, −0 to +10) | 71 (66–74; 69–74) / 76 (72–83; 74–79) | equal (+6%, −3 to +21)  |
| glibc 512m | `@Isolated()` / Piscina          | 95 (94–98; 94–96) / 103 (99–106; 99–105)   | **+8% (+1 to +11)**    | 71 (66–74; 69–74) / 80 (76–81; 77–81) | **+11% (+2 to +20)**    |
| glibc 1g   | `@Isolated()` / `worker_threads` | 95 (94–96; 94–96) / 104 (100–105; 101–105) | **+8% (+4 to +10)**    | 68 (64–70; 65–70) / 76 (72–80; 74–79) | **+11% (+3 to +20)**    |
| glibc 1g   | `@Isolated()` / Piscina          | 95 (94–96; 94–96) / 107 (101–108; 103–107) | **+11% (+4 to +12)**   | 68 (64–70; 65–70) / 80 (74–88; 77–82) | **+15% (+6 to +28)**    |
| musl 512m  | `@Isolated()` / `worker_threads` | 96 (95–97; 95–97) / 99 (99–100; 99–100)    | **+3% (+1 to +4)**     | 54 (48–61; 49–58) / 58 (55–66; 57–62) | equal (+7%, −10 to +27) |
| musl 512m  | `@Isolated()` / Piscina          | 96 (95–97; 95–97) / 100 (99–100; 99–100)   | **+4% (+2 to +5)**     | 54 (48–61; 49–58) / 59 (56–63; 57–62) | equal (+9%, −9 to +23)  |
| musl 1g    | `@Isolated()` / `worker_threads` | 96 (95–96; 95–96) / 100 (99–101; 99–100)   | **+4% (+2 to +6)**     | 54 (52–57; 52–56) / 60 (55–66; 57–63) | equal (+9%, −2 to +22)  |
| musl 1g    | `@Isolated()` / Piscina          | 96 (95–96; 95–96) / 100 (99–102; 100–101)  | **+4% (+2 to +7)**     | 54 (52–57; 52–56) / 61 (55–68; 57–67) | equal (+11%, −4 to +24) |

Leyyo's isolated row is lower at 60 s beyond the ranges in RSS on seven of the eight pairs (+3% to
+11%, medians 3 to 12 MB apart; equal on glibc 512m against `worker_threads`), and in `memory.current` on glibc only (three
of four; equal on musl). Part of it is the start: before the first call the Leyyo row is already
2 to 3 MB lower in RSS (the medians of the tables above). N = 10 per row, one machine, one day.

**The verdict.**

- **The RSS comes back after an isolated call, on glibc and on musl, under either limit, but not
  at once.** Against its level before the first call, the process holds 26–42 MB more after the
  first call and 27–49 MB more after five (admin; medians of 10 processes for `@Isolated()`, the
  hand-written worker and Piscina, glibc and musl, 512 MB and 1 GB; the worker's isolate and its
  imports), the same on the three rows; after the first calls it stays level (no growth per call
  as on macOS). It is still there 1 s and, in nearly every process, 10 s after the last call.
  Between 10 and 20 s (20 and 30 s without the preload) it falls back to where the process started
  or below it: 95–107 MB on glibc and 96–100 MB on musl at 60 s, against 97–114 MB before the first
  call. The cgroup's `memory.current` falls with it, below its value before the first call (68–80
  MB on glibc, 54–61 MB on musl).
- **At 60 s, `@Isolated()` against NestJS's workers:** lower in RSS on seven of the eight pairs
  (+3 to +11%), equal on one; lower in `memory.current` on three of the four glibc pairs, equal on
  the musl ones (the table above, N = 10).
- **The reports runs** (up to 10 s only) show the same first part: 20–28 MB after the first call
  and 20–30 MB after five (the same medians), most of it still there 10 s after the fifth call.
- **The main-thread rows are trimmed too, but keep the area loaded.** They grow by 11 to 16 MB over
  the five calls and fall by 8 to 17 MB at the same time as the worker rows, ending between 6 MB
  below and 8 MB above their start (the start includes the garbage of the start-up). At 60 s the
  worker rows are 5 to 10 MB below the main-thread row of the same framework, except NestJS on
  glibc with 1 GB (equal); that is ExcelJS still loaded on the main thread.
- **What gives it back is V8's memory reducer of the main thread**, which runs once the process is
  idle: a probe without `measure.cjs` showed the same fall between 20 and 30 s, and started with
  `--no-memory-reducer` (on the hand-written worker row; Leyyo's `@Isolated()` refuses that flag in
  its worker's `execArgv`, see "Not measured") the process kept the 33 MB after 60 s. A process
  that never goes idle, a pod under steady traffic, may therefore keep the worker's memory until it
  does.
- **The limit changes the levels, not the return.** With `--memory=1g` V8 sizes its heap for the
  larger limit: the processes start 7 to 8 MB higher and isolated admin calls add 35–42 MB after
  the first and 35–49 MB after five, instead of 26–31 and 27–39 MB under 512 MB; both fall back the same way. Nothing came near either limit (the highest
  `memory.current` was 160 MB), and no process was killed for memory.
- **glibc against musl:** musl starts 7 MB higher in RSS and 7 to 10 MB lower in the cgroup;
  after the fall both end in the same range. No difference in whether the memory comes back.
- **macOS does the same, later.** A probe on the host (the same five rows, two processes each,
  `ps` read up to 60 s) found the RSS still at 173–179 MB after 30 s and back to 100–129 MB at
  60 s, the main-thread rows too (150 to 82–118 MB); the earlier "does not come back" was a reading
  at one second.

**For common-1463.** A `worker_threads` worker per call is enough to give the memory back in a
pod: once the worker is terminated and the process idles for 10 to 30 s, the RSS and the cgroup's
memory return to their level before the call, on glibc and on musl, under a 512 MB and a 1 GB limit;
a child-process mode is not needed for that. What a worker does not do is keep the peak low: during
a call the pod needs the worker's memory on top (admin: 26–42 MB after the first call, 27–49 MB
after five; medians of 10, glibc and musl, 512 MB and 1 GB), and a pod that is never idle keeps it longer;
the limit has to cover the peak of the concurrent isolated calls. The docs say both: memory comes
back after the worker ends and the process idles, not at once.

### The code of the lazy jobs

Counted without blank lines and comments, the weekly export alone:

| Row                            | Files | Lines                                       |
| ------------------------------ | ----- | ------------------------------------------- |
| Leyyo, `lazyEntry`             | 1     | 10                                          |
| Leyyo, `@Lazy()`               | 1     | 12                                          |
| Leyyo, `@Lazy()` `@Isolated()` | 1     | 13                                          |
| NestJS, `LazyModuleLoader`     | 1     | 14                                          |
| NestJS, `worker_threads`       | 3     | 35 (the runner of 21 shared with the areas) |
| NestJS, Piscina                | 2     | 19                                          |

```ts
// Leyyo: src/jobs-records/isolated-weekly-export.scheduler.ts
@Fqn(FQN)
@Lazy()
@Isolated()
@Scheduler({ pattern: '0 3 * * 1', description: 'the export of the bikes, in a worker' })
export class IsolatedWeeklyExportScheduler extends BaseScheduler<{ result: string }> {
  override async run(): Promise<{ result: string }> {
    return { result: await container.get(AdminService).bikes() };
  }
}

// Leyyo: an isolated area, src/isolated/admin.task.ts and its caller
@Isolated()
@Fqn(FQN)
export class AdminTask {
  private readonly _admin = inject(AdminService);
  bikes(): Promise<string> {
    return this._admin.bikes();
  }
}
const adminTask = isolated.entry<AdminTask>(
  'velo.shop.AdminTask',
  new URL('../isolated/admin.task.ts', import.meta.url),
);
// in the handler: return adminTask.run('bikes', []);

// NestJS, worker_threads: src/workers/worker-runner.ts (shared), admin.worker.ts, the job
run<T>(url: URL, data: unknown): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const worker = new Worker(url, { workerData: data });
    let isAnswered = false;
    worker.once('message', (message: T) => {
      isAnswered = true;
      resolve(message);
      void worker.terminate();
    });
    worker.once('error', reject);
    worker.once('exit', (code) => {
      if (!isAnswered) reject(new InternalServerErrorException(`worker exited with ${String(code)}`));
    });
  });
}
parentPort?.postMessage(await new AdminService().bikes()); // admin.worker.ts
@Cron('0 3 * * 1', { name: 'weekly-export', waitForCompletion: true })
async export(): Promise<void> {
  await this.workers.run(new URL('../workers/admin.worker.js', import.meta.url), undefined);
}

// NestJS, Piscina: src/workers/admin.task.ts and the job
export default function bikes(): Promise<string> {
  return new AdminService().bikes();
}
const pool = new Piscina({
  filename: new URL('../workers/admin.task.js', import.meta.url).href,
  minThreads: 0,
  maxThreads: 1,
});
@Cron('0 3 * * 1', { name: 'weekly-export', waitForCompletion: true })
async export(): Promise<void> {
  await pool.run(undefined);
}
```

The hand-written worker and the Piscina task make the service with `new`, without NestJS's
container; one that needs injected providers would have to start a Nest application context in
the worker (`NestFactory.createApplicationContext`), which is not measured. Leyyo's worker builds
its own container and injects (`inject(AdminService)`), and carries the context of the call, the
config and errors across.

## The run of 2026-12-12 (core 2.0.216)

Superseded by "Results".

Node.js 24.22.1, macOS arm64, Apple M3 Max; ES modules; `@leyyo/core` 2.0.216, `@leyyo/server`
2.0.105, `@leyyo/scheduler` 2.0.66; `@nestjs/core` 12.6.3 on Express, `@nestjs/schedule` 12.0.4
(cron 4.4.0), Piscina 5.3.2; 20 fresh processes per row and pass; median (min–max), a single value
when every run gave the same. Every run, step and simulated hour: `results/curve-2026-12-12.json`
(the full tables, as `commands/curve.cjs` prints them, can be rebuilt from it). The run took from
13:57 to 14:26 local time, on power, alone: the last of four commands of this repository run one
after another, with a load average of 4.01 at its start (left by the two before it) and 1.67 at
its end, on 16 cores. The runs of 2026-12-02, on Node.js 26.12.1 and `@leyyo/core` 2.0.140 and
2.0.141, stay in their files; "Against 2026-12-02" compares them.

### The step curve, 2026-12-12

Modules (main thread), the area packages loaded, the heap after `gc()` (main thread) and the RSS
(the process).

| Row                                                 | Start: first 200 | Start: modules, heap, RSS | Step 5         | Step 10        | Step 20                | Steps 1–20, sum  | Start plus steps 1–20 |
| --------------------------------------------------- | ---------------- | ------------------------- | -------------- | -------------- | ---------------------- | ---------------- | --------------------- |
| Leyyo, eager controllers                            | 364 ms (358–376) | 1,923, 44.9 MB, 181 MB    | 1,923, 45.4 MB | 1,925, 46.3 MB | 1,925, 48.8 MB, 190 MB | 61 ms (60–77)    | 425 ms (419–452)      |
| Leyyo, `@Lazy()` controllers                        | 129 ms (127–155) | 149, 17.2 MB, 110 MB      | 527, 24.3 MB   | 786, 31.7 MB   | 1,926, 49.4 MB, 173 MB | 320 ms (316–370) | 448 ms (443–506)      |
| Leyyo, units (`lazyEntry`)                          | 139 ms (137–142) | 169, 18.1 MB, 112 MB      | 542, 24.8 MB   | 796, 31.8 MB   | 1,926, 49.1 MB, 174 MB | 305 ms (302–337) | 445 ms (440–476)      |
| Leyyo, `@Lazy()`, reports and admin `@Isolated()`   | 129 ms (127–202) | 149, 17.2 MB, 111 MB      | 527, 24.3 MB   | 734, 28.0 MB   | 1,202, 37.3 MB, 187 MB | 421 ms (415–470) | 550 ms (544–627)      |
| NestJS, eager modules                               | 426 ms (423–463) | 2,579, 46.9 MB, 187 MB    | 2,579, 47.1 MB | 2,581, 47.9 MB | 2,581, 49.0 MB, 196 MB | 38 ms (35–42)    | 463 ms (461–504)      |
| NestJS, `LazyModuleLoader`                          | 189 ms (186–229) | 866, 19.2 MB, 111 MB      | 1,244, 25.8 MB | 1,503, 32.6 MB | 2,601, 49.6 MB, 169 MB | 283 ms (280–330) | 473 ms (466–559)      |
| NestJS, lazy, reports and admin in `worker_threads` | 188 ms (186–195) | 867, 19.2 MB, 111 MB      | 1,245, 25.8 MB | 1,451, 28.9 MB | 1,918, 37.6 MB, 184 MB | 420 ms (413–441) | 609 ms (601–636)      |
| NestJS, lazy, reports and admin in Piscina          | 190 ms (186–231) | 881, 19.5 MB, 115 MB      | 1,259, 26.1 MB | 1,465, 29.3 MB | 1,932, 37.9 MB, 187 MB | 426 ms (420–470) | 616 ms (609–663)      |

### A week of the areas, 2026-12-12

Calls in the week: rentals, coupons and billing 10,080 each; contacts, signup, reviews and
settings 168 each; profiles, reports, config and notifications 7 each; admin 1; the other eight
never. Modules, heap after `gc()` and RSS at the simulated time; "5 days 2 h" is the last point
before the weekly call of hour 123.

| Row                                                 | 0 h                    | 1 day                  | 5 days 2 h             | 1 week                 | The weekly call (admin) |
| --------------------------------------------------- | ---------------------- | ---------------------- | ---------------------- | ---------------------- | ----------------------- |
| Leyyo, eager controllers                            | 1,923, 44.9 MB, 181 MB | 1,925, 47.7 MB, 195 MB | 1,925, 48.1 MB, 210 MB | 1,925, 48.8 MB, 214 MB | 11.3 ms (11.0–14.1)     |
| Leyyo, `@Lazy()` controllers                        | 149, 17.2 MB, 111 MB   | 827, 34.7 MB, 161 MB   | 827, 35.1 MB, 172 MB   | 1,500, 43.8 MB, 196 MB | 101.2 ms (96.8–108.4)   |
| Leyyo, units (`lazyEntry`)                          | 169, 18.1 MB, 112 MB   | 836, 34.8 MB, 166 MB   | 836, 35.2 MB, 175 MB   | 1,508, 43.9 MB, 197 MB | 100.4 ms (96.0–114.9)   |
| Leyyo, `@Lazy()`, reports and admin `@Isolated()`   | 149, 17.2 MB, 111 MB   | 775, 31.1 MB, 178 MB   | 775, 31.5 MB, 217 MB   | 776, 31.7 MB, 258 MB   | 161.5 ms (158.6–172.1)  |
| NestJS, eager modules                               | 2,579, 46.9 MB, 187 MB | 2,581, 48.9 MB, 197 MB | 2,581, 49.3 MB, 221 MB | 2,581, 50.0 MB, 228 MB | 11.1 ms (11.0–11.4)     |
| NestJS, `LazyModuleLoader`                          | 866, 19.2 MB, 111 MB   | 1,544, 35.2 MB, 150 MB | 1,544, 35.6 MB, 173 MB | 2,175, 44.0 MB, 199 MB | 92.4 ms (88.0–99.8)     |
| NestJS, lazy, reports and admin in `worker_threads` | 867, 19.2 MB, 111 MB   | 1,492, 31.5 MB, 171 MB | 1,492, 31.9 MB, 226 MB | 1,492, 31.9 MB, 240 MB | 171.8 ms (169.2–200.6)  |
| NestJS, lazy, reports and admin in Piscina          | 881, 19.5 MB, 115 MB   | 1,506, 31.8 MB, 172 MB | 1,506, 32.3 MB, 227 MB | 1,506, 32.3 MB, 242 MB | 176.2 ms (172.1–180.3)  |

The weekly call is timed with `measure.cjs` preloaded, on one kept-alive connection after
millions of compressed-clock requests; on every lazy row it is slower than the first admin call
of "The heavy calls" (101.2 against 98.5 ms on Leyyo's `@Lazy()` row, 92.4 against 85.7 ms on
`LazyModuleLoader`).

### A week of the jobs, 2026-12-12

Runs in the week: reminders 1,008, payouts 168, daily-report 7, weekly-export 1 (hour 123).

| Row                                                | 0 h                    | 1 day                  | 1 week                 | First 200 of `/ping` | First run: reminders | payouts             | daily-report        | weekly-export          |
| -------------------------------------------------- | ---------------------- | ---------------------- | ---------------------- | -------------------- | -------------------- | ------------------- | ------------------- | ---------------------- |
| Leyyo, job imports its service                     | 1,189, 34.5 MB, 153 MB | 1,191, 36.3 MB, 156 MB | 1,191, 37.5 MB, 167 MB | 282 ms (279–353)     | 4.1 ms (4.0–5.1)     | 1.8 ms (1.7–2.3)    | 4.5 ms (4.4–5.3)    | 10.9 ms (10.7–12.3)    |
| Leyyo, job takes a unit through `lazyEntry`        | 208, 18.4 MB, 113 MB   | 520, 28.3 MB, 130 MB   | 1,192, 37.6 MB, 167 MB | 147 ms (145–151)     | 14.3 ms (14.2–14.7)  | 26.0 ms (25.6–26.7) | 25.4 ms (25.2–25.8) | 91.4 ms (90.6–109.3)   |
| Leyyo, `scheduler.lazy`                            | 204, 18.2 MB, 112 MB   | 519, 28.3 MB, 130 MB   | 1,192, 37.6 MB, 164 MB | 145 ms (143–234)     | 15.0 ms (14.8–19.5)  | 26.3 ms (26.0–29.2) | 26.1 ms (25.7–27.6) | 91.8 ms (90.9–97.5)    |
| Leyyo, `@Lazy()` jobs                              | 204, 18.5 MB, 112 MB   | 519, 28.6 MB, 130 MB   | 1,192, 37.9 MB, 165 MB | 147 ms (145–186)     | 15.1 ms (14.8–18.7)  | 26.5 ms (26.0–31.8) | 26.5 ms (25.7–31.5) | 92.1 ms (90.6–96.2)    |
| Leyyo, `@Lazy()`, weekly export `@Isolated()`      | 204, 18.5 MB, 113 MB   | 519, 28.6 MB, 129 MB   | 519, 29.3 MB, 186 MB   | 147 ms (144–246)     | 15.1 ms (14.8–19.8)  | 26.5 ms (26.2–29.1) | 26.1 ms (25.8–28.2) | 159.0 ms (157.0–171.5) |
| NestJS, `@Cron` with the service imported          | 1,813, 35.8 MB, 155 MB | 1,815, 36.6 MB, 157 MB | 1,815, 37.4 MB, 165 MB | 328 ms (322–368)     | 4.4 ms (2.5–5.4)     | 0.0 ms (0.0–0.1)    | 3.7 ms (3.6–4.3)    | 10.5 ms (10.3–11.9)    |
| NestJS, `@Cron` with `LazyModuleLoader`            | 873, 20.1 MB, 115 MB   | 1,188, 29.1 MB, 133 MB | 1,819, 37.7 MB, 168 MB | 199 ms (196–223)     | 12.4 ms (12.2–18.6)  | 24.6 ms (23.6–27.5) | 24.6 ms (24.3–27.0) | 87.5 ms (83.9–101.1)   |
| NestJS, `@Cron`, weekly export in `worker_threads` | 874, 20.1 MB, 116 MB   | 1,189, 29.1 MB, 133 MB | 1,189, 29.5 MB, 179 MB | 198 ms (196–236)     | 12.3 ms (12.1–13.3)  | 24.4 ms (23.7–24.7) | 24.5 ms (24.3–24.8) | 155.2 ms (154.0–164.3) |
| NestJS, `@Cron`, weekly export in Piscina          | 888, 20.4 MB, 116 MB   | 1,203, 29.4 MB, 134 MB | 1,203, 29.9 MB, 179 MB | 200 ms (197–210)     | 12.4 ms (12.1–12.8)  | 24.3 ms (24.0–25.4) | 24.6 ms (24.2–24.9) | 159.5 ms (158.3–190.5) |

The payouts job is synchronous (Stripe's client is made, no call leaves the process); NestJS's
`fireOnTick` returns at once for it, Leyyo's run still writes its run records.

### The heavy calls, on the main thread and in a worker, 2026-12-12

Five calls in a fresh process: the first, then four more. Heap: the main thread's, before the
first call, at its peak during it, right after it (after `gc()`) and one second later. RSS: the
process's, the same points and one second after the fifth call.

| Row                                      | Area    | First call             | Calls 2–5              | Main-thread modules | Heap before → peak → after → 1 s | RSS before → peak → after → 1 s → after call 5 |
| ---------------------------------------- | ------- | ---------------------- | ---------------------- | ------------------- | -------------------------------- | ---------------------------------------------- |
| Leyyo, `@Lazy()` (main thread)           | admin   | 98.5 ms (94.8–113.8)   | 6.0 ms (4.0–14.6)      | 149 → 822           | 17.2 → 39.8 → 26.3 → 26.1 MB     | 110 → 133 → 133 → 134 → 144 MB                 |
| Leyyo, `@Isolated()`                     | admin   | 168.0 ms (165.0–184.4) | 147.6 ms (141.8–183.7) | 149 → 150           | 17.2 → 20.1 → 17.6 → 17.6 MB     | 110 → 159 → 159 → 152 → 170 MB                 |
| NestJS, `LazyModuleLoader` (main thread) | admin   | 85.7 ms (83.8–101.9)   | 6.4 ms (3.7–13.5)      | 866 → 1,497         | 19.2 → 37.0 → 27.7 → 27.6 MB     | 111 → 137 → 138 → 138 → 151 MB                 |
| NestJS, `worker_threads`                 | admin   | 179.4 ms (175.7–189.6) | 158.6 ms (155.2–186.8) | 867 → 867           | 19.2 → 19.7 → 19.3 → 19.3 MB     | 111 → 159 → 155 → 155 → 169 MB                 |
| NestJS, Piscina                          | admin   | 181.3 ms (178.6–196.5) | 160.3 ms (2.8–207.4)   | 881 → 881           | 19.5 → 20.1 → 19.6 → 19.6 MB     | 115 → 164 → 159 → 159 → 178 MB                 |
| Leyyo, `@Lazy()` (main thread)           | reports | 26.1 ms (25.7–28.4)    | 1.5 ms (0.9–4.2)       | 149 → 202           | 17.2 → 27.1 → 21.2 → 21.2 MB     | 111 → 116 → 118 → 118 → 119 MB                 |
| Leyyo, `@Isolated()`                     | reports | 96.2 ms (94.2–118.9)   | 74.9 ms (72.4–102.8)   | 149 → 150           | 17.2 → 20.2 → 17.6 → 17.6 MB     | 111 → 149 → 149 → 142 → 158 MB                 |
| NestJS, `LazyModuleLoader` (main thread) | reports | 24.4 ms (24.1–32.4)    | 1.4 ms (0.8–7.1)       | 866 → 919           | 19.2 → 27.6 → 23.1 → 23.1 MB     | 111 → 117 → 118 → 119 → 120 MB                 |
| NestJS, `worker_threads`                 | reports | 111.4 ms (110.6–134.0) | 91.8 ms (90.8–121.5)   | 867 → 867           | 19.2 → 19.7 → 19.3 → 19.3 MB     | 111 → 148 → 143 → 143 → 153 MB                 |
| NestJS, Piscina                          | reports | 112.1 ms (111.7–117.0) | 92.5 ms (0.8–121.7)    | 881 → 881           | 19.5 → 20.1 → 19.6 → 19.6 MB     | 112 → 150 → 149 → 145 → 156 MB                 |

The low ends of Piscina's calls 2–5 (2.8 and 0.8 ms) are calls that found the previous thread
still alive: an idle thread ends "at once", but not before a call that follows right after.

### Like with like, 2026-12-12

(Nest − Leyyo) / Nest of the medians, positive when Leyyo is lower; "equal" where the min–max
ranges overlap. Every pair and measure is in `results/curve-2026-12-12.json` (`comparisons`); the
verdicts that are not "equal" on a time are in bold.

| Part, measure                | Eager: Leyyo / NestJS  | Lazy: `@Lazy()` / `LazyModuleLoader` | Lazy: units / `LazyModuleLoader` | Worker: `@Isolated()` / `worker_threads` | Worker: `@Isolated()` / Piscina |
| ---------------------------- | ---------------------- | ------------------------------------ | -------------------------------- | ---------------------------------------- | ------------------------------- |
| Areas: first 200             | **+15% (+11 to +23)**  | **+32% (+17 to +45)**                | **+26% (+24 to +40)**            | equal (+31%, −9 to +35)                  | equal (+32%, −8 to +45)         |
| Areas: modules at start      | +25%                   | +83%                                 | +80%                             | +83%                                     | +83%                            |
| Areas: heap at start         | +4%                    | +10%                                 | +6%                              | +10%                                     | +12%                            |
| Areas: RSS at start          | equal (+3%, −1 to +10) | equal (+1%, −2 to +7)                | equal (−1%, −4 to +5)            | equal (+0%, −5 to +4)                    | equal (+4%, −3 to +6)           |
| Areas: modules at step 20    | +25%                   | +26%                                 | +26%                             | +37%                                     | +38%                            |
| Areas: heap at step 20       | +0%                    | +0%                                  | +1%                              | +1%                                      | +2%                             |
| Areas: RSS at step 20        | equal (+3%, −3 to +11) | equal (−2%, −10 to +6)               | equal (−3%, −7 to +4)            | equal (−2%, −9 to +6)                    | equal (+0%, −7 to +7)           |
| Areas: steps 1–20, sum       | **−58% (−117 to −42)** | equal (−13%, −32 to +4)              | equal (−8%, −20 to +8)           | equal (−0%, −14 to +6)                   | equal (+1%, −12 to +12)         |
| Areas: start plus steps 1–20 | **+8% (+2 to +17)**    | equal (+5%, −9 to +21)               | equal (+6%, −2 to +21)           | equal (+10%, −4 to +15)                  | equal (+11%, −3 to +18)         |
| Week: modules, 1 day         | +25%                   | +46%                                 | +46%                             | +48%                                     | +49%                            |
| Week: heap, 1 day            | +3%                    | +1%                                  | +1%                              | +1%                                      | +2%                             |
| Week: RSS, 1 day             | equal (+1%, −4 to +7)  | equal (−7%, −14 to +1)               | −11% (−18 to −3)                 | equal (−4%, −9 to +3)                    | equal (−3%, −8 to +4)           |
| Week: modules, 1 week        | +25%                   | +31%                                 | +31%                             | +48%                                     | +48%                            |
| Week: heap, 1 week           | +2%                    | +0%                                  | +0%                              | +1%                                      | +2%                             |
| Week: RSS, 1 week            | +6% (+4 to +9)         | equal (+2%, −2 to +4)                | equal (+1%, −4 to +2)            | −7% (−10 to −4)                          | −6% (−10 to −2)                 |
| Week: the weekly call        | equal (−2%, −29 to +3) | equal (−9%, −23 to +3)               | equal (−9%, −31 to +4)           | equal (+6%, −2 to +21)                   | equal (+8%, +0 to +12)          |

| Part, measure                    | Eager: Leyyo / NestJS           | Lazy: `@Lazy()` / `LazyModuleLoader` | Lazy: `scheduler.lazy` / `LazyModuleLoader` | Lazy: `lazyEntry` / `LazyModuleLoader` | Worker: `@Isolated()` / `worker_threads` | Worker: `@Isolated()` / Piscina |
| -------------------------------- | ------------------------------- | ------------------------------------ | ------------------------------------------- | -------------------------------------- | ---------------------------------------- | ------------------------------- |
| Jobs: first 200                  | equal (+14%, −10 to +24)        | **+26% (+5 to +35)**                 | equal (+27%, −20 to +36)                    | **+26% (+23 to +35)**                  | equal (+26%, −25 to +39)                 | equal (+26%, −25 to +31)        |
| Jobs: modules at start           | +34%                            | +77%                                 | +77%                                        | +76%                                   | +77%                                     | +77%                            |
| Jobs: heap at start              | +4% (+3 to +4)                  | +8%                                  | +9%                                         | +9%                                    | +8%                                      | +9%                             |
| Jobs: RSS at start               | equal (+2%, −3 to +8)           | equal (+3%, −3 to +8)                | equal (+3%, −3 to +8)                       | equal (+2%, −5 to +7)                  | equal (+2%, −6 to +8)                    | equal (+3%, −6 to +9)           |
| Jobs: modules, 1 week            | +34%                            | +34%                                 | +34%                                        | +34%                                   | +56%                                     | +57%                            |
| Jobs: heap, 1 week               | −0%                             | −0%                                  | +0%                                         | +0%                                    | +1%                                      | +2%                             |
| Jobs: RSS, 1 week                | equal (−1%, −10 to +6)          | equal (+2%, −12 to +7)               | equal (+2%, −11 to +8)                      | equal (+0%, −12 to +7)                 | equal (−4%, −10 to +6)                   | equal (−4%, −10 to +7)          |
| Jobs: first run of reminders     | equal (+8%, −103 to +26)        | equal (−22%, −54 to +20)             | equal (−21%, −61 to +20)                    | equal (−15%, −21 to +24)               | **−22% (−64 to −11)**                    | **−21% (−64 to −16)**           |
| Jobs: first run of payouts       | **−5369%** (1.8 against 0.0 ms) | equal (−8%, −35 to +5)               | equal (−7%, −24 to +5)                      | equal (−6%, −13 to +7)                 | **−9% (−23 to −6)**                      | **−9% (−21 to −3)**             |
| Jobs: first run of daily-report  | **−21% (−48 to −2)**            | equal (−8%, −30 to +5)               | equal (−6%, −14 to +5)                      | equal (−3%, −6 to +7)                  | **−7% (−16 to −4)**                      | **−6% (−17 to −3)**             |
| Jobs: first run of weekly-export | equal (−4%, −19 to +11)         | equal (−5%, −15 to +10)              | equal (−5%, −16 to +10)                     | equal (−4%, −30 to +10)                | equal (−2%, −11 to +4)                   | equal (+0%, −8 to +18)          |

The RSS of the jobs at 1 h and at 1 day is equal on every pair.

| Heavy calls, measure        | Main thread: `@Lazy()` / `LazyModuleLoader`, admin | reports     | Worker: `@Isolated()` / `worker_threads`, admin | reports      | Worker: `@Isolated()` / Piscina, admin | reports           |
| --------------------------- | -------------------------------------------------- | ----------- | ----------------------------------------------- | ------------ | -------------------------------------- | ----------------- |
| First call                  | equal (−15%)                                       | equal (−7%) | equal (+6%)                                     | equal (+14%) | equal (+7%)                            | equal (+14%)      |
| Calls 2–5                   | equal (+7%)                                        | equal (−5%) | equal (+7%)                                     | equal (+18%) | equal (+8%)                            | equal (+19%)      |
| Main modules after the call | +45%                                               | +78%        | +83%                                            | +83%         | +83%                                   | +83%              |
| Heap after the call         | +5%                                                | +8%         | +9%                                             | +9%          | +10% (+10 to +13)                      | +10% (+10 to +13) |
| Peak RSS during the call    | equal (+3%)                                        | equal (+1%) | equal (+0%)                                     | equal (−1%)  | equal (+3%)                            | equal (+0%)       |
| RSS 1 s after the call      | equal (+4%)                                        | equal (+1%) | equal (+2%)                                     | equal (+1%)  | +4% (+1 to +10)                        | equal (+2%)       |
| RSS 1 s after call 5        | equal (+5%)                                        | equal (+0%) | equal (−1%)                                     | equal (−3%)  | equal (+5%)                            | equal (−1%)       |

### What the numbers of 2026-12-12 said

- **The start is lower on Leyyo on every pair by the medians, beyond the spread on five of the
  eleven.** Beyond the spread: the areas on the eager pair (364 against 426 ms, +15%) and on the
  two lazy pairs (129 and 139 against 189 ms, +32% and +26%), the jobs on `@Lazy()` jobs and on
  `lazyEntry` (147 against 199 ms, +26%). The six others are equal through one slow Leyyo run
  each, with the medians 14% to 32% lower: the areas of the `@Isolated()` row (one run of 202 ms,
  the others at most 137 ms, against NestJS's 186 to 231 ms), the eager jobs (353 ms, the others
  at most 318 ms, against 322 to 368 ms), `scheduler.lazy` (234 ms, the others at most 190 ms,
  against 196 to 223 ms) and the `@Isolated()` jobs (246 ms, the others at most 156 ms).
- **Where NestJS is ahead beyond the spread:** the sum of the twenty first calls on the eager rows
  (38 against 61 ms, −58%); the first payouts run on the eager rows (0.0 against 1.8 ms: Leyyo's
  run writes its run records) and the first daily-report run there (3.7 against 4.5 ms, −21%);
  on the two worker job pairs, the first runs of reminders, payouts and daily-report (12.3 to 12.4
  against 15.1 ms, 24.3 to 24.4 against 26.5 ms, 24.5 to 24.6 against 26.1 ms; −6% to −22%),
  which run on the main thread there as on the lazy rows; the RSS after a day of the areas on the
  unit row (150 against 166 MB, −11%; the `@Lazy()` row's −7% is inside the ranges); and the RSS
  after a week of the areas on both worker pairs (240 and 242 against 258 MB, −7% and −6%).
- **Equal, with NestJS's median lower:** the sum of the twenty first calls on the lazy rows (283
  against 320 ms on `@Lazy()`, −13%, and 305 ms on units, −8%), the weekly call on the lazy rows
  (92.4 against 101.2 ms), every first job run on the lazy rows (reminders 12.4 against 14.3 to
  15.1 ms, weekly-export 87.5 against 91.4 to 92.1 ms) and the first admin and reports call on the
  main thread (85.7 against 98.5 ms, −15%; 24.4 against 26.1 ms, −7%).
- **Equal, with Leyyo's median lower:** every call in a worker (`@Isolated()` against
  `worker_threads` and Piscina: admin 168.0 against 179.4 and 181.3 ms first, reports 96.2 against
  111.4 and 112.1 ms), the start plus the twenty first calls on the lazy and worker pairs (+5% to
  +11%).
- **Where Leyyo is lower beyond the spread besides the start:** the start plus the twenty first
  calls on the eager rows (425 against 463 ms, +8%), the RSS after a week of the areas on the
  eager rows (214 against 228 MB, +6%), the RSS one second after an isolated admin call against
  Piscina (152 against 159 MB, +4%); and modules and heap, on every pair and at every point but
  the heap after a week of the jobs, which is level (37.5 against 37.4 MB eager, 37.9 against 37.7
  MB `@Lazy()`): at start +76% to +83% modules and +6% to +12% heap on the lazy and worker pairs,
  +25% and +4% on the areas eager pair, +34% and +4% on the jobs eager pair; after everything is
  loaded the gap closes to +25% to +26% modules and 0 to 1% heap (step 20 of the areas), the size
  of the framework under the areas.
- **RSS is equal almost everywhere.** It follows what the process touched, both frameworks alike;
  the exceptions are the four above.
- **Lazy against eager on one side** (not a headline): Leyyo's `@Lazy()` row starts with 149
  modules and 17.2 MB against 1,923 and 44.9 MB eager, NestJS's lazy row with 866 and 19.2 MB
  against 2,579 and 46.9 MB; once all twenty areas are called both lazy rows hold what the eager
  ones hold (1,926 against 1,925 on Leyyo, 2,601 against 2,581 on NestJS).

### Against 2026-12-02

The runs of 2026-12-02 (`results/curve-2026-12-02.json`, the timings again on a quieter machine in
`results/curve-2026-12-02-quiet.json`, see "Busy against quiet machine") ran on Node.js 26.12.1,
`@leyyo/core` 2.0.140 (2.0.141 in the quiet run), `@leyyo/server` 2.0.56 and `@leyyo/scheduler`
2.0.42; the runs above on Node.js 24.22.1 (the `.nvmrc` since 2026-12-04), `@leyyo/core` 2.0.216,
`@leyyo/server` 2.0.105 and `@leyyo/scheduler` 2.0.66, with the same NestJS packages. The Node.js
version changed with them, so a difference on both sides is not a release of either.

- **The start holds a little more on both sides.** Leyyo: 149 modules and 17.2 MB on the `@Lazy()`
  row against 137 and 15.9 MB, 1,923 and 44.9 MB eager against 1,911 and 43.0 MB, 1,189 and 34.5
  MB on the plain jobs against 1,164 and 32.5 MB. NestJS: 866 and 19.2 MB against 864 and 19.0 MB,
  2,579 and 46.9 MB against 2,577 and 46.3 MB. Leyyo's lead in heap at the start of the lazy pairs
  goes from +12% to +17% down to +6% to +12%.
- **The times, against the quiet run.** Faster on both sides: the first 200 of the areas 385 → 364
  ms eager and 136 → 129 ms lazy on Leyyo, 452 → 426 ms and 198 → 189 ms on NestJS; the sum of
  the twenty first calls 72 → 61 ms eager and 356 → 320 ms lazy on Leyyo, 42 → 38 ms and 299 → 283
  ms on NestJS; the first admin call on the main thread 111.7 → 98.5 ms on Leyyo, 95.9 → 85.7 ms
  on NestJS; the first reminders run on `scheduler.lazy` 16.1 → 15.0 ms, on `LazyModuleLoader`
  13.9 → 12.4 ms. In a worker the admin call is a little slower on both sides (163.2 → 168.0 ms
  on Leyyo, 172.8 → 179.4 ms on `worker_threads`).
- **Verdicts that changed.** No longer beyond the spread: the start of the areas on both worker
  pairs and of the jobs on `scheduler.lazy` and on both worker pairs (each now equal through one
  slow Leyyo run), the start plus the twenty first calls against Piscina (+9% then, +11% equal
  now), and NestJS's lead on the first reminders run on `scheduler.lazy` (−16% then, −21% equal
  now). Now beyond the spread: on Leyyo's side the start plus the twenty first calls of the eager
  rows (+8%) and the RSS after a week of the eager areas (+6%); on NestJS's side the first
  daily-report run of the eager rows (−21%), the first reminders, payouts and daily-report runs of
  both worker job pairs (−6% to −22%) and the RSS after a week of the areas on both worker pairs
  (−7%, −6%). Unchanged: NestJS ahead on the eager sum of the twenty first calls (−69% then, −58%
  now) and on the eager payouts run, and on the RSS after a day of the unit row (−12% then, −11%
  now); Leyyo ahead in modules and heap.
- **The week of the jobs** ran on `@leyyo/scheduler` 2.0.66, whose memory store keeps at most 100
  runs per job (2.0.42 kept every run): Leyyo's heap after the week of the plain jobs is 37.5 MB
  against 37.4 MB on NestJS, where it was 35.4 MB against 37.0 MB on 2026-12-02.

### 2026-12-02 against 2026-11-27

- **Leyyo:** the start is smaller: 137 modules (`@Lazy()`) or 157 (units) against 382, 15.9 MB
  against 17.1 MB; 179 to 183 modules at the start of the lazy jobs against 403–407; the plain
  jobs 1,164 against 1,349 and 32.5 against 32.6 MB. After every area is called: 1,914 modules
  and 47.6 MB against 2,100 and 47.2 MB; after a week 1,488 and 42.3 MB against 1,682 and
  42.2 MB. The first 200: 163 ms against 213 ms (inside the wider ranges of today).
- **NestJS:** the same packages; the same modules (864, 2,577, 871, 1,811, 2,173, 1,817), the heap
  0.1–0.4 MB higher (the collection taken through V8's flag, see `workspaces/lazy`), the starts
  slower (260 against 238 ms lazy, 625 against 512 ms eager) on a busier machine.
- **New:** the eager Leyyo rows, `@Lazy()` controllers and jobs, `lazyEntry` in place of
  `catalog.resolve`, the worker rows, RSS at every point, the comparisons.

### Busy against quiet machine (2026-12-02)

The 2026-12-02 runs (`results/curve-2026-12-02.json`) were taken while other sessions built and tested on the machine; every
pair had a slow run, and it made every time "equal" while the medians differed by up to 43%. The
timing passes alone were run again the same day without other builds and tests:
`node workspaces/lazy-curve/commands/curve.cjs --no-build --timing-only --suffix quiet`, with
`--only steps`, `--only jobs` and `--only isolated` one after the other: the step curve's
first pass (the start and the twenty first calls), the jobs' first pass (the start and the first
run of each job) and the heavy calls (that part has one pass; its memory figures are kept in the
file but not compared here). The same method (N = 20, the rows alternating, a fresh process per
run, the built output) and the builds of commit `692dff6` as they were; Leyyo loads
`@leyyo/core` 2.0.141 from `node_modules`, the version of that commit's lock (the busy run
had 2.0.140; the patch is a small change in how a handler's answer is chosen). The modules, the
heap, the RSS and the simulated weeks are not run again: they do not depend on the load. Every
run: `results/curve-2026-12-02-quiet.json`; both runs side by side:
`node workspaces/lazy/commands/busy-quiet.cjs`.

**How the machine was kept quiet, and how quiet it was.** Before the run the 1-minute load
average was checked every 2 minutes for 30 minutes, waiting for it to fall below 2.5; it never
did (3.99 to 12.24, 15:00–15:30), so the run started anyway. The load came from processes that
are not Node.js and could not be stopped: the Docker Desktop VM, running the containers of other
projects at 63–295% CPU through the whole run, and a Chrome renderer at about 60%. No build or
test of another session ran during the parts kept here: a 15-second sampler logged every
process above 50% CPU, and before and after each part there was no other Node.js process using
the CPU (only idle helpers of other apps at 0%). The first try of the heavy calls overlapped
another session's `tsc --noEmit` and `vitest` (170–190% CPU from 15:42:40 to its end), so that
part was run again whole; in the repeat a `tsc` showed in one 15-second sample only (15:46:25),
under the one-minute rule.

| Part (local time)                 | Load average before (1, 5, 15 min) | After            |
| --------------------------------- | ---------------------------------- | ---------------- |
| `lazy` timings, 15:31–15:32       | 6.46, 7.29, 6.98                   | 5.39, 6.86, 6.84 |
| Step curve timings, 15:32–15:33   | 5.39, 6.86, 6.84                   | 3.23, 5.79, 6.43 |
| Job timings, 15:33–15:34          | 3.23, 5.79, 6.43                   | 4.18, 5.58, 6.30 |
| Heavy calls (repeat), 15:44–15:53 | 4.02, 4.10, 5.04                   | 6.10, 5.66, 5.43 |

So "quiet" means no other builds or tests, not an idle machine: the load stayed at 3 to 6.5, as high as before, but steady. It shows in the spread: NestJS's eager start has a p10–p90 of 419–476 ms instead of 523–950 ms, and the slowest start of any row is 496 ms instead of 1,223 ms. A few slow runs remain (142 ms on the first isolated report against a median of 83 ms; 38.6 ms on one first payouts run against 28.0 ms).

Across both topics 19 timing verdicts changed between the busy and the quiet run: 17 are now
lower on Leyyo beyond the spread and 2 on NestJS (the eager sum of the twenty first calls, the first
reminders run on `scheduler.lazy`); two more rows stayed equal and only changed the side of the
lower median. The payouts row was beyond the spread in both runs.

Median (min–max; p10–p90), Leyyo / NestJS, ms; p10 and p90 linear between the nearest runs. The
verdict stays on min–max: "equal" where the ranges overlap, otherwise (Nest − Leyyo) / Nest of
the medians; in bold the verdicts that are not "equal" in the quiet run.

The step curve:

| Pair                                     | Measure               | Busy: Leyyo / NestJS                                    | Busy                      | Quiet: Leyyo / NestJS                           | Quiet                   |
| ---------------------------------------- | --------------------- | ------------------------------------------------------- | ------------------------- | ----------------------------------------------- | ----------------------- |
| Eager                                    | First 200 of `/ping`  | 475 (439–531; 446–515) / 625 (511–1,223; 523–950)       | equal (+24%, −4 to +64)   | 385 (355–400; 363–394) / 452 (416–496; 419–476) | **+15% (+4 to +28)**    |
| Eager                                    | Steps 1–20, sum       | 92 (77–176; 79–118) / 64 (45–103; 49–77)                | equal (−45%, −293 to +25) | 72 (65–78; 66–78) / 42 (38–52; 39–46)           | **−69% (−106 to −24)**  |
| Eager                                    | Start plus steps 1–20 | 563 (526–665; 530–630) / 690 (568–1,307; 584–1,011)     | equal (+18%, −17 to +60)  | 455 (427–476; 429–470) / 496 (456–538; 459–521) | equal (+8%, −4 to +21)  |
| Lazy: `@Lazy()` / `LazyModuleLoader`     | First 200 of `/ping`  | 163 (145–667; 152–210) / 260 (225–422; 240–368)         | equal (+37%, −196 to +66) | 136 (124–150; 130–144) / 198 (186–215; 187–206) | **+31% (+19 to +42)**   |
| Lazy: `@Lazy()` / `LazyModuleLoader`     | Steps 1–20, sum       | 442 (397–831; 407–637) / 431 (340–935; 356–560)         | equal (−3%, −144 to +57)  | 356 (324–378; 329–373) / 299 (275–324; 282–316) | equal (−19%, −38 to +0) |
| Lazy: `@Lazy()` / `LazyModuleLoader`     | Start plus steps 1–20 | 600 (555–1,498; 569–804) / 685 (581–1,218; 596–945)     | equal (+12%, −158 to +54) | 488 (453–523; 459–519) / 498 (465–533; 474–521) | equal (+2%, −12 to +15) |
| Lazy: units / `LazyModuleLoader`         | First 200 of `/ping`  | 183 (157–392; 166–210) / 260 (225–422; 240–368)         | equal (+30%, −74 to +63)  | 145 (133–154; 139–153) / 198 (186–215; 187–206) | **+27% (+17 to +38)**   |
| Lazy: units / `LazyModuleLoader`         | Steps 1–20, sum       | 471 (392–843; 398–649) / 431 (340–935; 356–560)         | equal (−9%, −148 to +58)  | 337 (308–356; 317–351) / 299 (275–324; 282–316) | equal (−13%, −30 to +5) |
| Lazy: units / `LazyModuleLoader`         | Start plus steps 1–20 | 655 (564–1,042; 574–843) / 685 (581–1,218; 596–945)     | equal (+4%, −79 to +54)   | 485 (449–501; 460–498) / 498 (465–533; 474–521) | equal (+3%, −8 to +16)  |
| Worker: `@Isolated()` / `worker_threads` | First 200 of `/ping`  | 158 (145–771; 147–241) / 276 (208–360; 223–335)         | equal (+43%, −271 to +60) | 137 (125–147; 127–140) / 198 (181–210; 187–207) | **+31% (+19 to +40)**   |
| Worker: `@Isolated()` / `worker_threads` | Steps 1–20, sum       | 584 (496–1,240; 522–920) / 570 (506–985; 513–674)       | equal (−3%, −145 to +50)  | 447 (409–472; 419–466) / 433 (403–474; 406–457) | equal (−3%, −17 to +14) |
| Worker: `@Isolated()` / `worker_threads` | Start plus steps 1–20 | 742 (643–1,609; 674–1,385) / 837 (737–1,265; 759–999)   | equal (+11%, −118 to +49) | 585 (535–609; 552–599) / 631 (585–670; 601–656) | equal (+7%, −4 to +20)  |
| Worker: `@Isolated()` / Piscina          | First 200 of `/ping`  | 158 (145–771; 147–241) / 247 (221–948; 225–410)         | equal (+36%, −249 to +85) | 137 (125–147; 127–140) / 198 (181–230; 190–209) | **+31% (+19 to +46)**   |
| Worker: `@Isolated()` / Piscina          | Steps 1–20, sum       | 584 (496–1,240; 522–920) / 596 (512–872; 526–704)       | equal (+2%, −142 to +43)  | 447 (409–472; 419–466) / 443 (420–482; 421–455) | equal (−1%, −12 to +15) |
| Worker: `@Isolated()` / Piscina          | Start plus steps 1–20 | 742 (643–1,609; 674–1,385) / 866 (735–1,495; 751–1,083) | equal (+14%, −119 to +57) | 585 (535–609; 552–599) / 645 (610–687; 617–656) | **+9% (+0 to +22)**     |

The jobs:

| Pair                                        | Measure                    | Busy: Leyyo / NestJS                                                | Busy                      | Quiet: Leyyo / NestJS                                               | Quiet                       |
| ------------------------------------------- | -------------------------- | ------------------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------- | --------------------------- |
| Eager                                       | First 200 of `/ping`       | 377 (307–720; 325–463) / 474 (384–1,085; 399–691)                   | equal (+20%, −88 to +72)  | 287 (270–340; 278–301) / 334 (319–360; 326–351)                     | equal (+14%, −7 to +25)     |
| Eager                                       | First run of reminders     | 5.1 (4.2–8.3; 4.4–7.0) / 5.6 (3.2–8.2; 3.3–7.7)                     | equal (+10%, −159 to +49) | 4.0 (3.7–4.5; 3.7–4.3) / 4.0 (3.0–5.8; 3.0–5.2)                     | equal (+1%, −50 to +37)     |
| Eager                                       | First run of payouts       | 2.4 (2.0–3.4; 2.1–3.4) / 0.0 (0.0–0.1; 0.0–0.1)                     | −5162% (−10531 to −1252)  | 2.1 (1.7–2.5; 1.8–2.4) / 0.0 (0.0–0.1; 0.0–0.0)                     | **−5348% (−8473 to −3003)** |
| Eager                                       | First run of daily-report  | 5.0 (4.5–12.8; 4.7–6.7) / 4.5 (3.8–19.7; 4.1–6.8)                   | equal (−12%, −235 to +77) | 4.3 (3.8–4.8; 4.1–4.7) / 4.0 (3.5–4.5; 3.6–4.4)                     | equal (−9%, −35 to +16)     |
| Eager                                       | First run of weekly-export | 16.3 (11.9–57.5; 12.8–28.1) / 15.1 (11.7–83.6; 11.8–23.0)           | equal (−8%, −391 to +86)  | 11.7 (10.7–13.0; 11.0–12.8) / 11.2 (10.3–12.8; 10.7–12.0)           | equal (−4%, −27 to +16)     |
| Lazy: `@Lazy()` jobs / `LazyModuleLoader`   | First 200 of `/ping`       | 201 (154–580; 160–398) / 261 (230–731; 236–332)                     | equal (+23%, −152 to +79) | 148 (138–153; 139–150) / 206 (190–222; 198–215)                     | **+28% (+19 to +38)**       |
| Lazy: `@Lazy()` jobs / `LazyModuleLoader`   | First run of reminders     | 20.3 (17.1–52.2; 17.9–33.0) / 18.3 (14.9–47.4; 15.5–23.8)           | equal (−10%, −250 to +64) | 15.9 (14.7–18.1; 15.1–16.5) / 13.9 (12.6–14.8; 13.0–14.7)           | equal (−14%, −43 to +1)     |
| Lazy: `@Lazy()` jobs / `LazyModuleLoader`   | First run of payouts       | 38.5 (31.7–174.5; 32.8–90.7) / 33.7 (28.6–52.3; 29.3–40.7)          | equal (−14%, −510 to +39) | 27.8 (25.9–31.8; 26.6–30.9) / 26.2 (23.6–28.1; 24.3–27.3)           | equal (−6%, −35 to +8)      |
| Lazy: `@Lazy()` jobs / `LazyModuleLoader`   | First run of daily-report  | 32.9 (29.9–61.3; 30.6–49.5) / 32.4 (28.3–82.7; 29.5–45.2)           | equal (−2%, −117 to +64)  | 27.8 (25.8–30.7; 26.1–29.0) / 25.9 (24.2–29.6; 24.4–27.7)           | equal (−7%, −27 to +13)     |
| Lazy: `@Lazy()` jobs / `LazyModuleLoader`   | First run of weekly-export | 130.3 (111.3–692.7; 112.4–218.1) / 117.8 (102.4–205.2; 105.7–159.1) | equal (−11%, −576 to +46) | 95.3 (87.7–101.0; 88.8–99.2) / 86.2 (79.8–101.3; 81.5–94.6)         | equal (−10%, −27 to +13)    |
| Lazy: `scheduler.lazy` / `LazyModuleLoader` | First 200 of `/ping`       | 191 (152–537; 165–343) / 261 (230–731; 236–332)                     | equal (+27%, −133 to +79) | 148 (139–176; 140–156) / 206 (190–222; 198–215)                     | **+28% (+7 to +37)**        |
| Lazy: `scheduler.lazy` / `LazyModuleLoader` | First run of reminders     | 22.2 (17.2–58.1; 17.9–30.2) / 18.3 (14.9–47.4; 15.5–23.8)           | equal (−21%, −290 to +64) | 16.1 (14.9–17.9; 15.0–16.7) / 13.9 (12.6–14.8; 13.0–14.7)           | **−16% (−42 to −1)**        |
| Lazy: `scheduler.lazy` / `LazyModuleLoader` | First run of payouts       | 36.9 (30.4–130.7; 32.3–51.4) / 33.7 (28.6–52.3; 29.3–40.7)          | equal (−9%, −357 to +42)  | 28.4 (25.9–31.8; 26.1–30.6) / 26.2 (23.6–28.1; 24.3–27.3)           | equal (−8%, −35 to +8)      |
| Lazy: `scheduler.lazy` / `LazyModuleLoader` | First run of daily-report  | 33.9 (29.7–130.8; 31.4–44.6) / 32.4 (28.3–82.7; 29.5–45.2)          | equal (−5%, −362 to +64)  | 28.1 (25.9–31.1; 26.2–30.0) / 25.9 (24.2–29.6; 24.4–27.7)           | equal (−8%, −29 to +13)     |
| Lazy: `scheduler.lazy` / `LazyModuleLoader` | First run of weekly-export | 134.1 (103.7–767.2; 109.4–261.5) / 117.8 (102.4–205.2; 105.7–159.1) | equal (−14%, −649 to +49) | 95.9 (88.0–107.4; 89.5–99.8) / 86.2 (79.8–101.3; 81.5–94.6)         | equal (−11%, −35 to +13)    |
| Lazy: `lazyEntry` / `LazyModuleLoader`      | First 200 of `/ping`       | 175 (158–540; 168–220) / 261 (230–731; 236–332)                     | equal (+33%, −135 to +78) | 147 (139–164; 141–156) / 206 (190–222; 198–215)                     | **+29% (+14 to +37)**       |
| Lazy: `lazyEntry` / `LazyModuleLoader`      | First run of reminders     | 18.4 (15.9–39.5; 16.7–23.5) / 18.3 (14.9–47.4; 15.5–23.8)           | equal (−0%, −165 to +66)  | 15.4 (14.0–16.9; 14.1–16.3) / 13.9 (12.6–14.8; 13.0–14.7)           | equal (−11%, −34 to +5)     |
| Lazy: `lazyEntry` / `LazyModuleLoader`      | First run of payouts       | 36.2 (30.3–138.8; 31.6–94.7) / 33.7 (28.6–52.3; 29.3–40.7)          | equal (−8%, −385 to +42)  | 27.7 (25.4–31.4; 25.6–29.8) / 26.2 (23.6–28.1; 24.3–27.3)           | equal (−6%, −33 to +10)     |
| Lazy: `lazyEntry` / `LazyModuleLoader`      | First run of daily-report  | 32.2 (28.9–192.4; 30.5–49.9) / 32.4 (28.3–82.7; 29.5–45.2)          | equal (+1%, −580 to +65)  | 27.7 (25.4–32.5; 25.6–29.9) / 25.9 (24.2–29.6; 24.4–27.7)           | equal (−7%, −34 to +14)     |
| Lazy: `lazyEntry` / `LazyModuleLoader`      | First run of weekly-export | 133.2 (106.7–483.6; 112.3–243.0) / 117.8 (102.4–205.2; 105.7–159.1) | equal (−13%, −372 to +48) | 95.8 (87.9–104.1; 90.8–102.0) / 86.2 (79.8–101.3; 81.5–94.6)        | equal (−11%, −31 to +13)    |
| Worker: `@Isolated()` / `worker_threads`    | First 200 of `/ping`       | 186 (155–543; 160–242) / 261 (226–644; 234–334)                     | equal (+29%, −140 to +76) | 148 (139–156; 141–152) / 205 (191–214; 193–214)                     | **+28% (+18 to +35)**       |
| Worker: `@Isolated()` / `worker_threads`    | First run of reminders     | 20.5 (16.8–36.5; 17.6–28.5) / 17.1 (14.5–52.1; 15.4–44.9)           | equal (−20%, −152 to +68) | 16.1 (14.6–17.3; 15.1–16.9) / 13.7 (12.4–15.4; 12.7–14.8)           | equal (−18%, −39 to +5)     |
| Worker: `@Isolated()` / `worker_threads`    | First run of payouts       | 38.4 (31.8–128.7; 33.7–62.6) / 33.6 (27.2–125.4; 29.1–63.5)         | equal (−14%, −374 to +75) | 28.0 (26.0–38.6; 26.1–30.1) / 25.5 (22.7–29.3; 23.9–27.4)           | equal (−10%, −70 to +11)    |
| Worker: `@Isolated()` / `worker_threads`    | First run of daily-report  | 33.5 (29.8–65.8; 31.5–44.6) / 33.4 (28.7–186.1; 30.1–46.0)          | equal (−0%, −129 to +84)  | 28.1 (26.1–30.4; 26.4–29.7) / 25.6 (24.1–31.5; 24.3–27.2)           | equal (−9%, −26 to +17)     |
| Worker: `@Isolated()` / `worker_threads`    | First run of weekly-export | 205.6 (172.1–478.4; 176.4–353.5) / 209.1 (171.5–571.4; 185.2–286.1) | equal (+2%, −179 to +70)  | 154.5 (141.7–162.3; 147.2–159.1) / 155.6 (142.4–164.5; 145.1–163.4) | equal (+1%, −14 to +14)     |
| Worker: `@Isolated()` / Piscina             | First 200 of `/ping`       | 186 (155–543; 160–242) / 263 (228–422; 231–294)                     | equal (+29%, −138 to +63) | 148 (139–156; 141–152) / 204 (195–220; 196–215)                     | **+28% (+20 to +37)**       |
| Worker: `@Isolated()` / Piscina             | First run of reminders     | 20.5 (16.8–36.5; 17.6–28.5) / 17.8 (14.9–48.4; 15.2–24.1)           | equal (−15%, −144 to +65) | 16.1 (14.6–17.3; 15.1–16.9) / 14.1 (12.6–15.7; 13.2–14.8)           | equal (−14%, −37 to +7)     |
| Worker: `@Isolated()` / Piscina             | First run of payouts       | 38.4 (31.8–128.7; 33.7–62.6) / 30.2 (26.8–64.7; 27.5–42.3)          | equal (−27%, −381 to +51) | 28.0 (26.0–38.6; 26.1–30.1) / 24.6 (22.8–28.5; 23.3–27.8)           | equal (−14%, −69 to +9)     |
| Worker: `@Isolated()` / Piscina             | First run of daily-report  | 33.5 (29.8–65.8; 31.5–44.6) / 32.4 (28.5–92.7; 29.7–41.6)           | equal (−3%, −131 to +68)  | 28.1 (26.1–30.4; 26.4–29.7) / 26.3 (23.8–29.2; 24.9–27.7)           | equal (−7%, −28 to +11)     |
| Worker: `@Isolated()` / Piscina             | First run of weekly-export | 205.6 (172.1–478.4; 176.4–353.5) / 223.6 (177.7–382.3; 184.6–308.9) | equal (+8%, −169 to +55)  | 154.5 (141.7–162.3; 147.2–159.1) / 158.0 (149.3–168.5; 150.3–166.4) | equal (+2%, −9 to +16)      |

The heavy calls (the time of the request; on the worker rows the worker's start, its imports and
the work):

| Pair                                        | Measure             | Busy: Leyyo / NestJS                                                | Busy                        | Quiet: Leyyo / NestJS                                               | Quiet                       |
| ------------------------------------------- | ------------------- | ------------------------------------------------------------------- | --------------------------- | ------------------------------------------------------------------- | --------------------------- |
| Main thread: `@Lazy()` / `LazyModuleLoader` | admin, first call   | 135.1 (120.1–198.3; 122.5–195.8) / 116.7 (101.9–387.9; 105.5–190.8) | equal (−16%, −95 to +69)    | 111.7 (98.3–130.5; 98.7–121.8) / 95.9 (88.1–112.3; 91.0–109.6)      | equal (−16%, −48 to +12)    |
| Main thread: `@Lazy()` / `LazyModuleLoader` | admin, calls 2–5    | 8.0 (4.8–26.5; 5.8–15.1) / 7.7 (3.9–33.7; 5.2–17.4)                 | equal (−4%, −579 to +86)    | 7.5 (5.0–14.5; 5.7–11.9) / 7.4 (3.9–14.1; 4.9–10.7)                 | equal (−1%, −272 to +65)    |
| Worker: `@Isolated()` / `worker_threads`    | admin, first call   | 191.8 (170.0–431.8; 176.6–244.4) / 211.8 (183.8–392.1; 197.8–262.6) | equal (+9%, −135 to +57)    | 163.2 (143.3–182.3; 153.5–176.0) / 172.8 (162.1–192.5; 164.8–182.2) | equal (+6%, −12 to +26)     |
| Worker: `@Isolated()` / `worker_threads`    | admin, calls 2–5    | 170.4 (150.0–297.8; 157.6–238.5) / 194.7 (165.6–315.6; 176.7–261.1) | equal (+12%, −80 to +52)    | 150.9 (128.6–190.4; 140.6–166.9) / 167.8 (145.4–231.5; 152.9–188.8) | equal (+10%, −31 to +44)    |
| Worker: `@Isolated()` / Piscina             | admin, first call   | 191.8 (170.0–431.8; 176.6–244.4) / 220.0 (194.1–345.6; 198.0–269.8) | equal (+13%, −122 to +51)   | 163.2 (143.3–182.3; 153.5–176.0) / 187.1 (164.1–200.5; 168.0–194.6) | equal (+13%, −11 to +29)    |
| Worker: `@Isolated()` / Piscina             | admin, calls 2–5    | 170.4 (150.0–297.8; 157.6–238.5) / 193.6 (3.6–441.9; 7.1–269.7)     | equal (+12%, −8172 to +66)  | 150.9 (128.6–190.4; 140.6–166.9) / 170.5 (3.3–193.9; 3.6–186.7)     | equal (+12%, −5670 to +34)  |
| Main thread: `@Lazy()` / `LazyModuleLoader` | reports, first call | 36.2 (32.3–90.3; 33.3–72.9) / 33.5 (29.8–122.5; 30.1–40.0)          | equal (−8%, −203 to +74)    | 32.5 (29.5–38.1; 30.6–35.2) / 28.3 (24.5–31.1; 26.3–29.7)           | equal (−15%, −56 to +5)     |
| Main thread: `@Lazy()` / `LazyModuleLoader` | reports, calls 2–5  | 1.5 (0.9–91.9; 1.1–2.8) / 1.2 (0.7–4.0; 0.9–2.2)                    | equal (−21%, −13029 to +78) | 1.8 (0.9–4.3; 1.2–3.1) / 1.2 (0.7–4.7; 0.9–2.6)                     | equal (−50%, −514 to +81)   |
| Worker: `@Isolated()` / `worker_threads`    | reports, first call | 95.9 (87.6–223.8; 89.1–126.1) / 121.3 (110.8–185.6; 113.1–134.3)    | equal (+21%, −102 to +53)   | 82.5 (75.9–142.4; 78.8–88.8) / 106.4 (89.9–120.2; 98.5–110.6)       | equal (+22%, −58 to +37)    |
| Worker: `@Isolated()` / `worker_threads`    | reports, calls 2–5  | 80.9 (72.3–133.2; 75.3–97.5) / 109.2 (97.6–266.5; 99.8–153.0)       | equal (+26%, −36 to +73)    | 73.9 (62.6–95.0; 67.2–89.0) / 97.1 (81.4–123.3; 89.0–111.2)         | equal (+24%, −17 to +49)    |
| Worker: `@Isolated()` / Piscina             | reports, first call | 95.9 (87.6–223.8; 89.1–126.1) / 124.7 (112.4–299.0; 114.9–152.6)    | equal (+23%, −99 to +71)    | 82.5 (75.9–142.4; 78.8–88.8) / 103.8 (90.3–117.5; 94.8–113.1)       | equal (+20%, −58 to +35)    |
| Worker: `@Isolated()` / Piscina             | reports, calls 2–5  | 80.9 (72.3–133.2; 75.3–97.5) / 115.5 (1.4–191.7; 97.3–154.9)        | equal (+30%, −9414 to +62)  | 73.9 (62.6–95.0; 67.2–89.0) / 98.6 (0.9–123.0; 1.3–112.6)           | equal (+25%, −10456 to +49) |

What changed:

- **Ten starts are no longer equal; Leyyo is lower on all ten.** The first 200 of the areas
  on every pair (eager +15%, 385 against 452 ms; lazy, units and both worker rows +27% to +31%,
  136–145 against 198 ms) and of the jobs on every lazy and worker pair (+28% to +29%, 147–148
  against 204–206 ms). The eager jobs pair stays equal (287 against 334 ms, +14%; the ranges
  touch at 340 against 319 ms).
- **Start plus the twenty first calls** is lower on Leyyo against Piscina, +9% (585 against
  645 ms), just beyond the spread; equal on the other four pairs (+2% to +8%).
- **NestJS is ahead beyond the spread on two more timings.** The sum of the twenty first calls on
  the eager rows: 42.4 against 71.5 ms, −69%. Each eager call is a few milliseconds, and Leyyo's takes
  1.5 ms more on average, so Leyyo's faster start (67 ms) still makes the total equal. And the
  first run of reminders on `scheduler.lazy`: 13.9 against 16.1 ms, −16%. The first payouts run
  on the eager rows stays ahead on NestJS as before (0.0 against 2.1 ms).
- **Still equal, with NestJS's median lower:** the sum of the twenty first calls on the lazy rows
  (299 against 356 ms on `@Lazy()`, −19%, and 337 ms on units, −13%; the p10–p90 just touch,
  329–373 against 282–316 ms) and on the worker rows (−3%, −1%); every first job run on the lazy
  and worker rows (−6% to −18%, reminders 13.7–14.1 against 15.4–16.1 ms, weekly-export 86.2
  against 95.3–95.9 ms on `LazyModuleLoader`); the eager daily-report and weekly-export runs
  (−9%, −4%); the first admin and report call on the main thread (95.9 against 111.7 ms, −16%;
  28.3 against 32.5 ms, −15%) and the later calls there (−1%, −50% of 1.2 against 1.8 ms).
- **Still equal, with Leyyo's median lower:** every call in a worker (`@Isolated()` against
  `worker_threads` and Piscina, +6% to +25%: admin 163 against 173 and 187 ms, reports 83
  against 104–106 ms first), the weekly export in a worker (+1%, +2%), the eager first reminders
  run (+1%).
- **Every run got faster** on both sides (the areas' lazy start 163 → 136 ms on Leyyo,
  260 → 198 ms on NestJS), and the slow outliers that decided the busy verdicts are gone.

## Measured again alone (2026-12-27)

Superseded by "Results"; kept for what it explains about the first calls of the eager row and the warm-up.

`node workspaces/lazy-curve/commands/curve.cjs`, 20 runs per row in alternating order, from 16:04
to 16:33 at a load average of 1.64 at the start (darwin arm64, Node.js 24.22.1; `@leyyo/core`
2.0.319, `@leyyo/server` 2.0.167, `@nestjs/core` 12.7.6); every run in
`results/curve-2026-12-27.json`. Medians with the lowest and the highest, against the rows of
2026-12-12 that were still NestJS's:

| Row                            | Measure                                | Leyyo               | NestJS                                   | Now                                              |
| ------------------------------ | -------------------------------------- | ------------------- | ---------------------------------------- | ------------------------------------------------ |
| Eager, steps                   | the twenty first calls, summed         | 66 ms (65–70)       | 38 ms (35–40)                            | NestJS ahead, as before (61 against 38)          |
| Eager, jobs                    | first run of payouts                   | 1.7 ms (1.6–2.2)    | 0.0 ms (0.0–0.1)                         | NestJS ahead, as before (1.8 against 0.0)        |
| Eager, jobs                    | first run of daily-report              | 4.0 ms (3.8–4.3)    | 3.8 ms (3.6–4.7)                         | equal (was 4.5 against 3.7)                      |
| A worker per export            | first run of reminders                 | 17.7 ms (15.3–22.9) | 12.9 ms (12.4–13.9)                      | NestJS ahead (was 15.1 against 12.3)             |
| A worker per export            | first runs of payouts and daily-report | 28.0 and 27.5 ms    | 25.9 and 25.1 ms (Piscina 25.9 and 25.0) | equal (was 26.5 against 24.4, 26.1 against 24.5) |
| Units, areas                   | RSS after a day                        | 164 MB (161–171)    | 152 MB (148–165)                         | equal (was 166 against 150)                      |
| A worker per heavy call, areas | RSS after a week                       | 249 MB (231–259)    | 241 and 227 MB (222–246, 224–244)        | equal (was 258 against 240 and 242)              |

The twenty first calls of the eager row used to start right after the first 200 of `/ping`,
while Leyyo was still warming up: NestJS makes its providers before it listens, Leyyo after (the
warm-up of `SERVER_SHOULD_WARM_UP`, on in production), and on Kubernetes the startup probe of
`@leyyo/app-infra` answers 503 until it is done. The rest of the gap was Node.js's own: the first
`Intl.DateTimeFormat` of a process loads the time-zone data, about 10 ms, which NestJS pays at
start (its logger makes its formatter when its module loads) and Leyyo paid at the first call that
showed a date (rentals, luxon: 12.2 against 2.9 ms; every other area was equal).

Since `@leyyo/server` 2.0.168 the warm-up formats one date first (server-t779), and since
2026-12-27 the Leyyo `/ping` of this topic answers 503 until the warm-up is done, as that probe
does, so a start ends where the first request would come. Measured again the same day
(`--only steps --timing-only`, 17:30, a load of 2.14, `results/curve-2026-12-27-warm-intl.json`):

| Eager row                        | Leyyo            | NestJS           |                         |
| -------------------------------- | ---------------- | ---------------- | ----------------------- |
| First 200 of `/ping`             | 402 ms (397–415) | 433 ms (425–443) | Leyyo 7 % less          |
| Steps 1–20, sum of the latencies | 35 ms (33–38)    | 38 ms (35–39)    | equal (the ranges meet) |
| Start plus steps 1–20            | 438 ms (434–448) | 471 ms (463–479) | Leyyo 7 % less          |

The lazy rows did not move: the warm-up makes only the routes mounted at start.

Leyyo stayed ahead where it was: the first 200 of `/ping` (356 against 421 ms eager, 157 against
204 and 207 ms with workers), the modules at start (1,952 against 2,582 eager, 665 against 1,343
on units after an hour) and the RSS of the eager row after a week (213 against 229 MB).

## Left as it is, on purpose

- **A job's first run builds what it uses.** Leyyo makes a singleton at its first use; NestJS
  makes every provider at bootstrap. In the row whose job imports its service, the first payouts
  run builds the service and its Stripe client, 1.7 ms that NestJS paid at start (0.0 ms); that start is 314 against 365 ms. On `scheduler.lazy` each first run is 1 to 3 ms longer (reminders 16.0 against 13.4 ms, payouts 30.3 against 29.2), and the start is 158 against 218 ms. The four first runs add up to about 7 ms, once per process; the start saves about 50 to 60 ms on every start. An HTTP route is made by the warm-up after `listen` (server-537); a job has no request
  waiting on it, so it is not warmed.

## Not measured

- **Real time.** The clock is compressed: no real time passes between the simulated minutes, so
  the garbage collector, timers and the idle behaviour of a real day are not in the heap series; it
  shows what is loaded and kept, not the heap of a pod after a real week.
- **Timer libraries.** The jobs are driven, not timed. The NestJS rows load `@nestjs/schedule`
  with `cron` and `luxon` at start (22 modules beyond the frameworks); the Leyyo rows attach
  `ManualSchedulerProvider`, which times nothing, so they load no timer library. A production Leyyo
  application attaches a timing provider such as `@leyyo/scheduler-croner` (4 modules beyond
  `@leyyo/scheduler`, measured separately), which is not in the Leyyo rows.
- **`preloadMs`** of `scheduler.lazy`: it needs a timing provider that tells the next time of a
  pattern, which the manual provider does not; left off (its default).
- **Several pods.** `scheduler.lazy` imports a job only on the pod that claims its run; with one
  process here every run is claimed by it. On several pods the other pods would not load the job at
  all, which these numbers do not show.
- **The run records of the memory store.** The jobs entries keep their runs in the memory store of
  `@leyyo/scheduler`, attached with its reason (`schedulers.attachMemory('main', { memory: { reason } })`
  in every `src/jobs-*-main.ts`): since `@leyyo/scheduler` 2.0.62 a memory store outside
  `development` and `test` is refused at start without one (`leyyo.scheduler.memory-refused`; it
  was a warning), and the rows start as production. A store shared by the pods
  (`SchedulerRecords.create().configure({ store: 'main' }).attach()` of `@leyyo/scheduler-records`)
  would add a record store and its database driver to the packages each row holds, which is what
  the topic counts; `@nestjs/schedule` keeps no run records at all. The memory store keeps at most
  `SCHEDULER_MAX_RUNS_PER_JOB` runs per job (100; the oldest ended ones go first), so a pod on it
  levels off at 100 records per job. The week of "Results" was measured on `@leyyo/scheduler` 2.0.80 and that of 2026-12-12 on 2.0.66, with that limit; the week of 2026-12-02 on 2.0.42, whose memory store had no count limit
  and held every run of the compressed week (1,008 of reminders). How much of the heap of either
  week the records are was not measured.
- **`isolated` and process-only Node.js options.** `@Isolated()` starts its worker with
  `execArgv: process.execArgv` (the README of `@leyyo/core`, "Options"). Node.js refuses some
  options of a process in a worker's `execArgv` given explicitly (`ERR_WORKER_INVALID_EXEC_ARGV`),
  `--expose-gc` among them, while a worker without `execArgv` inherits them without a complaint;
  so every isolated call of a process started with `--expose-gc` fails with a 500. The preload of
  these measurements therefore takes `gc()` through V8 instead of the flag. Reported to
  leyyo/common-mono; not worked around in the application.
- **RSS on Linux under load.** "RSS on Linux" reads an idle process; a process that keeps serving
  requests between isolated calls (V8's memory reducer waits for idle) and several isolated calls
  at once were not measured. Nor were amd64, a real Kubernetes node or memory pressure near the
  limit. `--no-memory-reducer`, like `--expose-gc`, cannot be given to a process with `@Isolated()`
  calls: Node.js refuses it in the worker's `execArgv`.
- **A run that exited.** One timing run of the `worker_threads` job row (and one in an earlier,
  aborted run of the whole command) ended with exit code 1 during the first runs of the jobs; the
  output of those runs is not kept, and 25 runs of the same steps afterwards did not repeat it.
  The command now runs such a run once more and logs it.
- **Latency with the preload.** The latency of the weekly area call and of the weekly job in the
  week come from processes with `measure.cjs` preloaded (a resolve hook and `gc()` every hour); the
  step curve and the jobs' first runs are timed without it and come out about 10 ms lower for exceljs.
- **Bundled output** of the twenty areas and the jobs: bundled only in `workspaces/lazy`.
- **A NestJS application context in the worker** (a worker that injects providers): not written.
- **Serverless platforms, CommonJS output, other machines and Node.js versions, throughput under
  load**: as in `workspaces/lazy`.
