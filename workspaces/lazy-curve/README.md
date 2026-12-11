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
| Leyyo, `@Lazy()` controllers                                      | `leyyo/`, `dist/main.js`        | each controller (`src/records/`) is marked `@Lazy()`, mounted from `src/leyyo.lazy.gen.ts` (`leyyo gen`) and imported with its service and package by its first request (common-1475)                                                                     |
| Leyyo, units (`lazyEntry`)                                        | `leyyo/`, `dist/units-main.js`  | the controllers are imported at start; each service is a unit, taken through `lazyEntry` (common-1462) on the first call; served under `/units/...`                                                                                                       |
| Leyyo, `@Lazy()`, reports and admin `@Isolated()`                 | `leyyo/`, `dist/main.js`        | the process of the `@Lazy()` row; reports and admin are called on `/isolated/reports` and `/isolated/admin`, whose controllers run `ReportsTask` and `AdminTask` (`@Isolated()`, common-1463) through `isolated.entry`: every call is a worker of its own |
| NestJS, eager modules                                             | `nest/`, `dist/eager-main.js`   | one module per area, imported by the application module                                                                                                                                                                                                   |
| NestJS, `LazyModuleLoader`                                        | `nest/`, `dist/lazy-main.js`    | the controllers sit in the application module and load their area's module with `LazyModuleLoader`                                                                                                                                                        |
| NestJS, `LazyModuleLoader`, reports and admin in `worker_threads` | `nest/`, `dist/worker-main.js`  | the lazy row, except that reports and admin run in a `worker_threads` worker per call, written by hand (`src/workers/worker-runner.ts`, `*.worker.ts`): NestJS has nothing of its own for it                                                              |
| NestJS, `LazyModuleLoader`, reports and admin in Piscina          | `nest/`, `dist/piscina-main.js` | the lazy row, except that reports and admin run in a Piscina 5.3.2 pool (`src/workers/*.task.ts`), `minThreads: 0`, `maxThreads: 1`, the default `idleTimeout` (an idle thread ends at once)                                                              |

The Leyyo rows are one package; `leyyo gen` reads a package as one application and reports a lazy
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

| Row                                                | Where                                  | How the job loads its service                                                                                                                                                              |
| -------------------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Leyyo, job imports its service                     | `leyyo/`, `dist/jobs-plain-main.js`    | `@Scheduler` of `@leyyo/scheduler`, the service and its package imported at the top                                                                                                        |
| Leyyo, job takes a unit through `lazyEntry`        | `leyyo/`, `dist/jobs-main.js`          | the class is imported at start (its decorator must run), so it stays light and takes its service from a unit through `lazyEntry` (common-1462; `catalog.resolve` before)                   |
| Leyyo, `scheduler.lazy`                            | `leyyo/`, `dist/jobs-lazy-main.js`     | the job's file is the entry of a unit and `scheduler.lazy(fqn, { pattern })` its declaration (it rests on `lazyHost` of `@leyyo/core`); imported by the first run                          |
| Leyyo, `@Lazy()` jobs                              | `leyyo/`, `dist/jobs-records-main.js`  | `@Fqn @Lazy() @Scheduler({ pattern })` on the class; `leyyo gen` writes the options into `leyyo.lazy.gen.ts`, the scheduler times the job from there and imports its file on the first run |
| Leyyo, `@Lazy()`, weekly export `@Isolated()`      | `leyyo/`, `dist/jobs-isolated-main.js` | the three other jobs as in the row above; the weekly export is `@Lazy() @Isolated()`: every run is a worker that imports the job, its service and exceljs                                  |
| NestJS, `@Cron` with the service imported          | `nest/`, `dist/jobs-eager-main.js`     | `@nestjs/schedule` as documented: `@Cron` on a provider method, the service injected                                                                                                       |
| NestJS, `@Cron` with `LazyModuleLoader`            | `nest/`, `dist/jobs-lazy-main.js`      | the `@Cron` method loads its area's module through `LazyModuleLoader`                                                                                                                      |
| NestJS, `@Cron`, weekly export in `worker_threads` | `nest/`, `dist/jobs-worker-main.js`    | the three other jobs as in the row above; the weekly export runs in a hand-written `worker_threads` worker per run                                                                         |
| NestJS, `@Cron`, weekly export in Piscina          | `nest/`, `dist/jobs-piscina-main.js`   | the three other jobs as in the row above; the weekly export runs in a Piscina pool (`minThreads: 0`)                                                                                       |

The two `@Lazy()` job processes import the same `leyyo.lazy.gen.ts`, so each times five jobs (the
four and the other weekly export) and runs four; the fifth is mounted from its record and never
imported (nvl-t85). They also mount the 22 lazy controller routes of the records, without importing them.

## Run it

```sh
node workspaces/lazy-curve/commands/curve.cjs                       # builds, 20 runs per row and pass
node workspaces/lazy-curve/commands/curve.cjs --runs 10 --no-build
node workspaces/lazy-curve/commands/curve.cjs --only steps          # or week, jobs, isolated
node workspaces/lazy-curve/commands/curve.cjs --no-build --timing-only --only steps,jobs,isolated --suffix quiet
node workspaces/lazy-curve/commands/curve.cjs --no-build --rss --runs 10 --suffix linux-glibc   # in Docker, see "RSS on Linux"
npm test -w @leyyo/nest-vs-leyyo-lazy-curve                         # nvl-t69 to nvl-t74, nvl-t81 to nvl-t87
```

It prints Markdown tables, with the comparisons of eager against eager, lazy against lazy and a
worker against a worker, and writes every run, every step and every simulated hour to
`results/curve-<date>.json` (kept in the repository: `results/curve-2026-12-02.json` holds the
runs below, `results/curve-2026-12-02-quiet.json` the timings of "Busy against quiet machine";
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

## Results (2026-12-02)

Node.js 26.12.1, macOS arm64, Apple M3 Max; ES modules; `@leyyo/core` 2.0.140, `@leyyo/server`
2.0.56, `@leyyo/scheduler` 2.0.42; `@nestjs/core` 12.6.3 on Express, `@nestjs/schedule` 12.0.4
(cron 4.4.0), Piscina 5.3.2; 20 fresh processes per row and pass; median (min–max), a single value
when every run gave the same. Every run, step and simulated hour: `results/curve-2026-12-02.json`
(the full tables, as `commands/curve.cjs` prints them, can be rebuilt from it). Other sessions ran
builds and tests on the machine meanwhile, so the time ranges are wide; a check run of the step
curve (10 more processes per row) gave medians inside these ranges on every row. One run of the
`worker_threads` job row ended with exit code 1 and was run again (see "Not measured").

### The step curve

Modules (main thread), the area packages loaded, the heap after `gc()` (main thread) and the RSS
(the process).

| Row                                                 | Start: first 200   | Start: modules, heap, RSS | Step 5         | Step 10        | Step 20                | Steps 1–20, sum    | Start plus steps 1–20 |
| --------------------------------------------------- | ------------------ | ------------------------- | -------------- | -------------- | ---------------------- | ------------------ | --------------------- |
| Leyyo, eager controllers                            | 475 ms (439–531)   | 1,911, 43.0 MB, 210 MB    | 1,911, 43.5 MB | 1,913, 44.5 MB | 1,913, 47.1 MB, 224 MB | 92 ms (77–176)     | 563 ms (527–665)      |
| Leyyo, `@Lazy()` controllers                        | 163 ms (145–667)   | 137, 15.9 MB, 119 MB      | 515, 22.9 MB   | 774, 30.3 MB   | 1,914, 47.6 MB, 189 MB | 442 ms (397–831)   | 600 ms (555–1,498)    |
| Leyyo, units (`lazyEntry`)                          | 182 ms (157–392)   | 157, 16.8 MB, 121 MB      | 530, 23.4 MB   | 784, 30.4 MB   | 1,914, 47.3 MB, 188 MB | 471 ms (392–843)   | 655 ms (563–1,042)    |
| Leyyo, `@Lazy()`, reports and admin `@Isolated()`   | 158 ms (145–771)   | 137, 15.9 MB, 119 MB      | 515, 22.9 MB   | 722, 26.6 MB   | 1,190, 35.7 MB, 205 MB | 584 ms (496–1,240) | 742 ms (644–1,609)    |
| NestJS, eager modules                               | 625 ms (511–1,223) | 2,577, 46.3 MB, 204 MB    | 2,577, 46.6 MB | 2,579, 47.4 MB | 2,579, 48.6 MB, 214 MB | 64 ms (45–103)     | 690 ms (568–1,306)    |
| NestJS, `LazyModuleLoader`                          | 260 ms (225–422)   | 864, 19.0 MB, 122 MB      | 1,242, 25.5 MB | 1,501, 32.3 MB | 2,599, 49.0 MB, 185 MB | 431 ms (340–935)   | 685 ms (581–1,218)    |
| NestJS, lazy, reports and admin in `worker_threads` | 276 ms (208–360)   | 865, 19.0 MB, 121 MB      | 1,243, 25.5 MB | 1,449, 28.6 MB | 1,916, 37.2 MB, 198 MB | 570 ms (505–985)   | 837 ms (737–1,264)    |
| NestJS, lazy, reports and admin in Piscina          | 246 ms (221–948)   | 879, 19.3 MB, 123 MB      | 1,257, 25.8 MB | 1,463, 28.9 MB | 1,930, 37.5 MB, 200 MB | 596 ms (512–872)   | 867 ms (735–1,494)    |

### A week of the areas

Calls in the week: rentals, coupons and billing 10,080 each; contacts, signup, reviews and
settings 168 each; profiles, reports, config and notifications 7 each; admin 1; the other eight
never. Modules, heap after `gc()` and RSS at the simulated time; "5 days 2 h" is the last point
before the weekly call of hour 123.

| Row                                                 | 0 h                    | 1 day                  | 5 days 2 h             | 1 week                 | The weekly call (admin) |
| --------------------------------------------------- | ---------------------- | ---------------------- | ---------------------- | ---------------------- | ----------------------- |
| Leyyo, eager controllers                            | 1,911, 43.0 MB, 209 MB | 1,913, 46.0 MB, 220 MB | 1,913, 46.5 MB, 191 MB | 1,913, 47.2 MB, 193 MB | 14.0 ms (12.1–42.7)     |
| Leyyo, `@Lazy()` controllers                        | 137, 15.9 MB, 119 MB   | 815, 33.5 MB, 180 MB   | 815, 33.9 MB, 166 MB   | 1,488, 42.3 MB, 191 MB | 282.2 ms (117.8–611.1)  |
| Leyyo, units (`lazyEntry`)                          | 157, 16.8 MB, 121 MB   | 824, 33.5 MB, 181 MB   | 824, 34.0 MB, 167 MB   | 1,496, 42.4 MB, 192 MB | 279.1 ms (126.1–532.3)  |
| Leyyo, `@Lazy()`, reports and admin `@Isolated()`   | 137, 15.9 MB, 118 MB   | 763, 29.7 MB, 184 MB   | 763, 30.2 MB, 201 MB   | 764, 30.4 MB, 206 MB   | 343.7 ms (171.7–535.3)  |
| NestJS, eager modules                               | 2,577, 46.3 MB, 203 MB | 2,579, 48.4 MB, 210 MB | 2,579, 48.8 MB, 217 MB | 2,579, 49.5 MB, 211 MB | 13.8 ms (11.6–34.4)     |
| NestJS, `LazyModuleLoader`                          | 864, 19.0 MB, 120 MB   | 1,542, 34.9 MB, 161 MB | 1,542, 35.4 MB, 169 MB | 2,173, 43.5 MB, 196 MB | 268.0 ms (101.9–573.8)  |
| NestJS, lazy, reports and admin in `worker_threads` | 865, 19.0 MB, 120 MB   | 1,490, 31.2 MB, 179 MB | 1,490, 31.6 MB, 192 MB | 1,490, 31.7 MB, 207 MB | 354.4 ms (218.7–683.4)  |
| NestJS, lazy, reports and admin in Piscina          | 879, 19.3 MB, 122 MB   | 1,504, 31.5 MB, 180 MB | 1,504, 32.0 MB, 193 MB | 1,504, 32.1 MB, 207 MB | 367.0 ms (190.6–545.3)  |

The weekly call is timed with `measure.cjs` preloaded, on one kept-alive connection after
millions of compressed-clock requests; it is slower than the cold first call of the step curve
on every lazy row.

### A week of the jobs

Runs in the week: reminders 1,008, payouts 168, daily-report 7, weekly-export 1 (hour 123).

| Row                                                | 0 h                    | 1 day                  | 1 week                 | First 200 of `/ping` | First run: reminders | payouts              | daily-report         | weekly-export          |
| -------------------------------------------------- | ---------------------- | ---------------------- | ---------------------- | -------------------- | -------------------- | -------------------- | -------------------- | ---------------------- |
| Leyyo, job imports its service                     | 1,164, 32.5 MB, 163 MB | 1,166, 34.1 MB, 167 MB | 1,166, 35.4 MB, 175 MB | 377 ms (307–720)     | 5.1 ms (4.2–8.3)     | 2.4 ms (2.0–3.4)     | 5.0 ms (4.5–12.8)    | 16.3 ms (11.9–57.5)    |
| Leyyo, job takes a unit through `lazyEntry`        | 183, 16.7 MB, 121 MB   | 495, 26.5 MB, 139 MB   | 1,167, 35.5 MB, 176 MB | 175 ms (158–540)     | 18.4 ms (15.9–39.5)  | 36.2 ms (30.3–138.8) | 32.2 ms (28.9–192.4) | 133.2 ms (106.7–483.6) |
| Leyyo, `scheduler.lazy`                            | 179, 16.6 MB, 120 MB   | 494, 26.5 MB, 139 MB   | 1,167, 35.5 MB, 175 MB | 190 ms (152–537)     | 22.2 ms (17.2–58.1)  | 36.9 ms (30.4–130.7) | 33.9 ms (29.7–130.8) | 134.1 ms (103.7–767.2) |
| Leyyo, `@Lazy()` jobs                              | 179, 16.8 MB, 121 MB   | 494, 26.7 MB, 140 MB   | 1,167, 35.7 MB, 174 MB | 201 ms (154–580)     | 20.3 ms (17.1–52.2)  | 38.5 ms (31.7–174.5) | 32.9 ms (29.9–61.3)  | 130.3 ms (111.3–692.7) |
| Leyyo, `@Lazy()`, weekly export `@Isolated()`      | 179, 16.8 MB, 120 MB   | 494, 26.7 MB, 140 MB   | 494, 27.4 MB, 184 MB   | 185 ms (155–543)     | 20.5 ms (16.8–36.5)  | 38.4 ms (31.8–128.7) | 33.5 ms (29.8–65.8)  | 205.6 ms (172.1–478.4) |
| NestJS, `@Cron` with the service imported          | 1,811, 35.4 MB, 164 MB | 1,813, 36.1 MB, 168 MB | 1,813, 37.0 MB, 176 MB | 474 ms (384–1,085)   | 5.6 ms (3.2–8.2)     | 0.0 ms (0.0–0.1)     | 4.5 ms (3.8–19.7)    | 15.1 ms (11.7–83.6)    |
| NestJS, `@Cron` with `LazyModuleLoader`            | 871, 20.0 MB, 124 MB   | 1,186, 28.9 MB, 145 MB | 1,817, 37.3 MB, 177 MB | 261 ms (230–731)     | 18.3 ms (14.9–47.4)  | 33.7 ms (28.6–52.3)  | 32.4 ms (28.3–82.7)  | 117.8 ms (102.4–205.2) |
| NestJS, `@Cron`, weekly export in `worker_threads` | 872, 20.0 MB, 123 MB   | 1,187, 29.0 MB, 145 MB | 1,187, 29.4 MB, 189 MB | 260 ms (226–644)     | 17.1 ms (14.5–52.1)  | 33.6 ms (27.2–125.4) | 33.4 ms (28.7–186.1) | 209.1 ms (171.5–571.4) |
| NestJS, `@Cron`, weekly export in Piscina          | 886, 20.2 MB, 127 MB   | 1,201, 29.2 MB, 148 MB | 1,201, 29.7 MB, 189 MB | 263 ms (228–422)     | 17.8 ms (14.9–48.4)  | 30.2 ms (26.8–64.7)  | 32.4 ms (28.5–92.7)  | 223.6 ms (177.7–382.3) |

The payouts job is synchronous (Stripe's client is made, no call leaves the process); NestJS's
`fireOnTick` returns at once for it, Leyyo's run still writes its run records.

### The heavy calls, on the main thread and in a worker

Five calls in a fresh process: the first, then four more. Heap: the main thread's, before the
first call, at its peak during it, right after it (after `gc()`) and one second later. RSS: the
process's, the same points and one second after the fifth call.

| Row                                      | Area    | First call             | Calls 2–5              | Main-thread modules | Heap before → peak → after → 1 s | RSS before → peak → after → 1 s → after call 5 |
| ---------------------------------------- | ------- | ---------------------- | ---------------------- | ------------------- | -------------------------------- | ---------------------------------------------- |
| Leyyo, `@Lazy()` (main thread)           | admin   | 135.0 ms (120.1–198.3) | 8.0 ms (4.8–26.5)      | 137 → 810           | 15.9 → 28.4 → 24.8 → 24.7 MB     | 119 → 142 → 142 → 142 → 151 MB                 |
| Leyyo, `@Isolated()`                     | admin   | 191.7 ms (170.0–431.8) | 170.4 ms (150.0–297.8) | 137 → 138           | 15.9 → 21.0 → 16.3 → 16.3 MB     | 118 → 167 → 163 → 162 → 179 MB                 |
| NestJS, `LazyModuleLoader` (main thread) | admin   | 116.7 ms (101.9–387.9) | 7.7 ms (3.9–33.7)      | 864 → 1,495         | 19.0 → 37.1 → 27.3 → 27.2 MB     | 120 → 148 → 149 → 149 → 160 MB                 |
| NestJS, `worker_threads`                 | admin   | 211.8 ms (183.8–392.1) | 194.7 ms (165.6–315.6) | 865 → 865           | 19.0 → 19.6 → 19.1 → 19.1 MB     | 121 → 166 → 162 → 162 → 174 MB                 |
| NestJS, Piscina                          | admin   | 220.0 ms (194.1–345.6) | 193.7 ms (3.6–441.9)   | 879 → 879           | 19.3 → 20.0 → 19.5 → 19.4 MB     | 122 → 168 → 164 → 163 → 176 MB                 |
| Leyyo, `@Lazy()` (main thread)           | reports | 36.1 ms (32.3–90.3)    | 1.4 ms (0.9–91.9)      | 137 → 190           | 15.9 → 21.5 → 20.1 → 20.0 MB     | 118 → 125 → 126 → 126 → 127 MB                 |
| Leyyo, `@Isolated()`                     | reports | 95.9 ms (87.6–223.8)   | 80.8 ms (72.3–133.2)   | 137 → 138           | 15.9 → 20.9 → 16.3 → 16.3 MB     | 118 → 152 → 147 → 147 → 165 MB                 |
| NestJS, `LazyModuleLoader` (main thread) | reports | 33.4 ms (29.8–122.5)   | 1.2 ms (0.7–4.0)       | 864 → 917           | 19.0 → 27.9 → 23.0 → 23.0 MB     | 121 → 128 → 129 → 130 → 131 MB                 |
| NestJS, `worker_threads`                 | reports | 121.3 ms (110.8–185.6) | 109.2 ms (97.6–266.5)  | 865 → 865           | 19.0 → 19.5 → 19.1 → 19.1 MB     | 120 → 154 → 150 → 150 → 166 MB                 |
| NestJS, Piscina                          | reports | 124.7 ms (112.4–299.0) | 115.5 ms (1.4–191.7)   | 879 → 879           | 19.3 → 20.0 → 19.5 → 19.5 MB     | 122 → 156 → 152 → 152 → 166 MB                 |

The low ends of Piscina's calls 2–5 (3.6 and 1.4 ms) are calls that found the previous thread
still alive: an idle thread ends "at once", but not before a call that follows right after.

### Like with like

(Nest − Leyyo) / Nest of the medians, positive when Leyyo is lower; "equal" where the min–max
ranges overlap. Every pair and measure is in `results/curve-2026-12-02.json` (`comparisons`). The
cells marked "(quiet)" changed their verdict in the run on a quieter machine (see "Busy against
quiet machine"); every other time kept it.

| Part, measure                | Eager: Leyyo / NestJS          | Lazy: `@Lazy()` / `LazyModuleLoader` | Lazy: units / `LazyModuleLoader` | Worker: `@Isolated()` / `worker_threads` | Worker: `@Isolated()` / Piscina |
| ---------------------------- | ------------------------------ | ------------------------------------ | -------------------------------- | ---------------------------------------- | ------------------------------- |
| Areas: first 200             | **+15% (+4 to +28)** (quiet)   | **+31% (+19 to +42)** (quiet)        | **+27% (+17 to +38)** (quiet)    | **+31% (+19 to +40)** (quiet)            | **+31% (+19 to +46)** (quiet)   |
| Areas: modules at start      | +26%                           | +84%                                 | +82%                             | +84%                                     | +84%                            |
| Areas: heap at start         | +7%                            | +16%                                 | +12%                             | +16%                                     | +17% (+17 to +18)               |
| Areas: RSS at start          | equal (−3%, −23 to +2)         | equal (+2%, −1 to +5)                | equal (+1%, −3 to +2)            | equal (+2%, −1 to +8)                    | equal (+3%, −1 to +9)           |
| Areas: modules at step 20    | +26%                           | +26%                                 | +26%                             | +38%                                     | +38%                            |
| Areas: heap at step 20       | +3%                            | +3%                                  | +3%                              | +4%                                      | +5%                             |
| Areas: RSS at step 20        | equal (−5%, −30 to +1)         | equal (−2%, −10 to +14)              | equal (−2%, −9 to +5)            | equal (−3%, −8 to +5)                    | equal (−3%, −16 to +6)          |
| Areas: steps 1–20, sum       | **−69% (−106 to −24)** (quiet) | equal (−3%, −144 to +58)             | equal (−9%, −148 to +58)         | equal (−3%, −145 to +50)                 | equal (+2%, −142 to +43)        |
| Areas: start plus steps 1–20 | equal (+18%, −17 to +60)       | equal (+12%, −158 to +54)            | equal (+4%, −79 to +54)          | equal (+11%, −118 to +49)                | **+9% (+0 to +22)** (quiet)     |
| Week: modules, 1 day         | +26%                           | +47%                                 | +47%                             | +49%                                     | +49%                            |
| Week: heap, 1 day            | +5%                            | +4%                                  | +4%                              | +5%                                      | +6%                             |
| Week: RSS, 1 day             | equal (−5%, −29 to +17)        | equal (−12%, −25 to +6)              | **−12% (−27 to −3)**             | equal (−3%, −18 to +11)                  | equal (−2%, −23 to +12)         |
| Week: modules, 1 week        | +26%                           | +32%                                 | +31%                             | +49%                                     | +49%                            |
| Week: heap, 1 week           | +5%                            | +3%                                  | +3%                              | +4%                                      | +5%                             |
| Week: RSS, 1 week            | equal (+8%, −32 to +27)        | equal (+3%, −15 to +14)              | equal (+2%, −11 to +20)          | equal (+0%, −59 to +31)                  | equal (+0%, −38 to +34)         |
| Week: the weekly call        | equal (−2%, −267 to +65)       | equal (−5%, −500 to +79)             | equal (−4%, −422 to +78)         | equal (+3%, −145 to +75)                 | equal (+6%, −181 to +69)        |

| Part, measure                    | Eager: Leyyo / NestJS           | Lazy: `@Lazy()` / `LazyModuleLoader` | Lazy: `scheduler.lazy` / `LazyModuleLoader` | Lazy: `lazyEntry` / `LazyModuleLoader` | Worker: `@Isolated()` / `worker_threads` | Worker: `@Isolated()` / Piscina |
| -------------------------------- | ------------------------------- | ------------------------------------ | ------------------------------------------- | -------------------------------------- | ---------------------------------------- | ------------------------------- |
| Jobs: first 200                  | equal (+20%, −88 to +72)        | **+28% (+19 to +38)** (quiet)        | **+28% (+7 to +37)** (quiet)                | **+29% (+14 to +37)** (quiet)          | **+28% (+18 to +35)** (quiet)            | **+28% (+20 to +37)** (quiet)   |
| Jobs: modules at start           | +36%                            | +79%                                 | +79%                                        | +79%                                   | +79%                                     | +80%                            |
| Jobs: heap at start              | +8%                             | +16%                                 | +17%                                        | +16%                                   | +16%                                     | +17%                            |
| Jobs: RSS at start               | equal (+0%, −3 to +5)           | equal (+2%, −1 to +6)                | equal (+3%, +0 to +6)                       | equal (+3%, −1 to +6)                  | equal (+2%, −4 to +7)                    | equal (+5%, −1 to +8)           |
| Jobs: modules, 1 week            | +36%                            | +36%                                 | +36%                                        | +36%                                   | +58%                                     | +59%                            |
| Jobs: heap, 1 week               | +4% (+4 to +5)                  | +4%                                  | +5%                                         | +5%                                    | +7%                                      | +8% (+7 to +8)                  |
| Jobs: RSS, 1 week                | equal (+1%, −10 to +28)         | equal (+2%, −11 to +15)              | equal (+2%, −11 to +12)                     | equal (+1%, −12 to +16)                | equal (+3%, −15 to +15)                  | equal (+3%, −13 to +15)         |
| Jobs: first run of payouts       | **−5162%** (2.4 against 0.0 ms) | equal (−14%, −510 to +39)            | equal (−9%, −357 to +42)                    | equal (−8%, −385 to +42)               | equal (−14%, −374 to +75)                | equal (−27%, −381 to +51)       |
| Jobs: first run of weekly-export | equal (−8%, −391 to +86)        | equal (−11%, −576 to +46)            | equal (−14%, −649 to +49)                   | equal (−13%, −372 to +48)              | equal (+2%, −179 to +70)                 | equal (+8%, −169 to +55)        |

The other first runs (reminders, daily-report) are equal on every pair, but one in the quiet run:
reminders on `scheduler.lazy`, where NestJS is ahead, −16% (−42 to −1), 13.9 against 16.1 ms. RSS at 1 h is lower on
Leyyo beyond the spread on the three lazy job pairs (+4 to +5%) and against Piscina (+7%, and +5%
at 1 day).

| Heavy calls, measure        | Main thread: `@Lazy()` / `LazyModuleLoader`, admin | reports           | Worker: `@Isolated()` / `worker_threads`, admin | reports      | Worker: `@Isolated()` / Piscina, admin | reports           |
| --------------------------- | -------------------------------------------------- | ----------------- | ----------------------------------------------- | ------------ | -------------------------------------- | ----------------- |
| First call                  | equal (−16%)                                       | equal (−8%)       | equal (+9%)                                     | equal (+21%) | equal (+13%)                           | equal (+23%)      |
| Calls 2–5                   | equal (−4%)                                        | equal (−22%)      | equal (+12%)                                    | equal (+26%) | equal (+12%)                           | equal (+30%)      |
| Main modules after the call | +46%                                               | +79%              | +84%                                            | +84%         | +84%                                   | +84%              |
| Heap after the call         | +9% (+9 to +10)                                    | +13% (+12 to +13) | +15%                                            | +15%         | +16% (+16 to +19)                      | +16% (+16 to +17) |
| Peak RSS during the call    | +4% (+1 to +9)                                     | equal (+2%)       | equal (−1%)                                     | equal (+1%)  | equal (+0%)                            | equal (+2%)       |
| RSS 1 s after the call      | equal (+5%)                                        | equal (+3%)       | equal (+0%)                                     | equal (+2%)  | equal (+1%)                            | equal (+3%)       |
| RSS 1 s after call 5        | equal (+5%)                                        | equal (+3%)       | equal (−2%)                                     | equal (+1%)  | equal (−1%)                            | equal (+1%)       |

### What the numbers say

- **Time is equal on every pair in the busy run**, by the rule: the medians of the first 200
  favour Leyyo (163 against 260 ms lazy, 475 against 625 ms eager), but every pair has a slow run
  that makes the ranges overlap. On a quieter machine the start is lower on Leyyo beyond the
  spread on every pair but the eager jobs (+15% to +31%), and NestJS is ahead beyond the spread
  on the sum of the twenty first calls of the eager rows and on one first job run (see "Busy
  against quiet machine"). Where the medians favour NestJS: the sum of the twenty first calls (442
  against 431 ms lazy, 92 against 64 ms eager), the weekly call on the lazy rows (282 against
  268 ms), most first runs of the lazy jobs (reminders, payouts, weekly-export: 18.3, 33.7 and
  117.8 ms on NestJS's lazy row against 20.3, 38.5 and 130.3 ms on Leyyo's `@Lazy()` row) and the
  first admin call on the main thread (116.7 against 135.0 ms). All of them inside the ranges.
- **Where NestJS is ahead beyond the spread:** in the quiet run, the sum of the twenty first calls
  on the eager rows (42.4 against 71.5 ms, −69%) and the first reminders run on `scheduler.lazy`
  (13.9 against 16.1 ms, −16%); in both runs, the first run of the synchronous payouts job on the
  eager rows (0.0 against 2.1 ms quiet, 2.4 ms busy: Leyyo's run writes its run records); and, in the busy run (the
  memory was not run again), the RSS after a day of the areas on the unit row (161 against 181 MB, −12%; the `@Lazy()` row's −12% is inside the
  ranges).
- **Where Leyyo is lower beyond the spread: modules and heap**, on every pair and at every point:
  at start +79 to +84% modules and +12 to +17% heap on the lazy and worker pairs, +26% and +7% on
  the areas eager pair, +36% and +8% on the jobs eager pair; after everything is loaded the gap
  closes to +26% modules and +3% heap (step 20 of the areas), as on 2026-11-27 the size of the
  framework under the areas.
- **RSS is equal almost everywhere.** It follows what the process touched, both frameworks alike;
  the lazy jobs at 1 h are 4–7% lower on Leyyo, the areas of the unit row at 1 day 12% higher.
- **Lazy against eager on one side** (not a headline): Leyyo's `@Lazy()` row starts with 137
  modules and 15.9 MB against 1,911 and 43.0 MB eager, NestJS's lazy row with 864 and 19.0 MB
  against 2,577 and 46.3 MB; once all twenty areas are called both lazy rows hold what the eager
  ones hold (1,914 against 1,913 on Leyyo, 2,599 against 2,579 on NestJS).

### Does memory come back after a heavy call?

- **On the main thread, never** (`@Lazy()`, units, `lazyEntry`, `scheduler.lazy`, `@Lazy()` jobs,
  `LazyModuleLoader`): after a week the lazy rows hold what the eager ones hold of the areas they
  called; ExcelJS stays from hour 123 to the end (1,488 modules and 42.3 MB on Leyyo, 2,173 and
  43.5 MB on NestJS; nvl-t69, nvl-t81, nvl-t71; jobs nvl-t72 to nvl-t74, nvl-t85). The core (`unit.ts`, a ready unit answers every later load at once) and
  NestJS's `LazyModuleLoader` (a loaded module returns its `ModuleRef`) both keep what they
  loaded, and Node.js's module cache keeps every imported file.
- **In a worker per call, the main thread gives it back, on both sides.** `@Isolated()` on Leyyo,
  a hand-written `worker_threads` worker and Piscina on NestJS all leave the main thread as it was:
  one module more on Leyyo (the file of the lazy controller that calls `isolated.entry`), none on
  NestJS; the heap after the call within 0.4 MB of the heap before it.
  Over the week, the isolated rows end at 764 modules and 30.4 MB (Leyyo) and 1,490 / 1,504
  modules and 31.7 / 32.1 MB (NestJS), against 1,488 and 2,173 on their main-thread lazy rows:
  ExcelJS and PDFKit are never on the main thread (nvl-t83, nvl-t84).
- **The RSS comes back late, on both sides** (corrected 2026-12-02, see "RSS on Linux"). An
  isolated admin call adds to the process's RSS, against its level before the first call, 26–42 MB
  after the first call and 27–49 MB after five (Linux: medians of 10 processes, `@Isolated()`,
  `worker_threads` and Piscina, glibc and musl, 512 MB and 1 GB; the worker's own V8 isolate and
  its imports). On macOS, read one second after the call, it was 30 to 50 MB and grew with the
  first calls (179 MB after five admin calls on Leyyo, 174 MB on `worker_threads`, 176 MB on
  Piscina, against 151 and 160 MB when the area is loaded once on the main thread). It falls back
  once the process is idle: 10–30 s after the last call on Linux and about 60 s on macOS, through
  V8's memory reducer. So a worker per call frees the main thread's heap and module cache at
  once, which keeps later GCs small, and the memory the pod is charged for once the process idles.
- **Why the week never fell.** In the week the isolated rows end with the highest RSS of the lazy
  rows (206 and 207 MB against 191 and 196 MB). `curve.cjs` sends the requests of every simulated
  minute one after the other and the next minute right after them, with no wait (the 31,000
  requests of the week take a few seconds), and reads the last point right after the last minute;
  the admin call of hour 123 is followed by 45 simulated hours of per-minute requests, about a
  quarter of those few seconds. The process is never idle for the 10–30 s (Linux) or about 60 s (macOS)
  after which the memory reducer gave the memory back above, so the week reads the worker's memory
  before it can come back. This follows from the script and from the `--no-memory-reducer` probe
  of "RSS on Linux"; a week with idle pauses was not run.
- **The cost per call:** every call pays the worker's start and its imports: admin about 170 ms
  on Leyyo and about 194 ms on NestJS's workers, reports 81 against 109–116 ms (calls 2–5,
  medians; equal by the ranges), against 8 and 1.4 ms on the main thread once loaded. Leyyo's
  worker imports the core (its container, config and context, as the README of `@leyyo/core`
  says: about 55 ms of the 70 ms of a trivial call); the hand-written worker imports nothing but
  the service, yet NestJS's worker rows are not faster. During an isolated call Leyyo's main heap
  rises by about 5 MB (to 21 MB), NestJS's by under 1 MB, and falls back after it.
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

### Against 2026-11-27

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

### Busy against quiet machine

The 2026-12-02 runs above were taken while other sessions built and tested on the machine; every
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
  levels off at 100 records per job. The week above was measured on `@leyyo/scheduler` 2.0.42,
  whose memory store had no count limit and held every run of the compressed week (1,008 of
  reminders); how much of the heap growth of that week they are was not measured, and the week was
  not measured again with the limit.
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
