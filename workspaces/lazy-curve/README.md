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
imported. They also mount the 22 lazy controller routes of the records, without importing them.

## Run it

```sh
node workspaces/lazy-curve/commands/curve.cjs                       # builds, 20 runs per row and pass
node workspaces/lazy-curve/commands/curve.cjs --runs 10 --no-build
node workspaces/lazy-curve/commands/curve.cjs --only steps          # or week, jobs, isolated
npm test -w @leyyo/nest-vs-leyyo-lazy-curve                         # nvl-t69 to nvl-t74, nvl-t81 to nvl-t87
```

It prints Markdown tables, with the comparisons of eager against eager, lazy against lazy and a
worker against a worker, and writes every run, every step and every simulated hour to
`results/curve-<date>.json` (kept in the repository: `results/curve-2026-12-02.json` holds the
runs below). It needs the Node.js of `.nvmrc` and the root `npm install`.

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
with `scheduler.runDue(Job, at)`; NestJS stops the real timers of `@nestjs/schedule` after the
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
ranges overlap. Every pair and measure is in `results/curve-2026-12-02.json` (`comparisons`).

| Part, measure                | Eager: Leyyo / NestJS     | Lazy: `@Lazy()` / `LazyModuleLoader` | Lazy: units / `LazyModuleLoader` | Worker: `@Isolated()` / `worker_threads` | Worker: `@Isolated()` / Piscina |
| ---------------------------- | ------------------------- | ------------------------------------ | -------------------------------- | ---------------------------------------- | ------------------------------- |
| Areas: first 200             | equal (+24%, −4 to +64)   | equal (+37%, −197 to +66)            | equal (+30%, −75 to +63)         | equal (+43%, −270 to +60)                | equal (+36%, −248 to +85)       |
| Areas: modules at start      | +26%                      | +84%                                 | +82%                             | +84%                                     | +84%                            |
| Areas: heap at start         | +7%                       | +16%                                 | +12%                             | +16%                                     | +17% (+17 to +18)               |
| Areas: RSS at start          | equal (−3%, −23 to +2)    | equal (+2%, −1 to +5)                | equal (+1%, −3 to +2)            | equal (+2%, −1 to +8)                    | equal (+3%, −1 to +9)           |
| Areas: modules at step 20    | +26%                      | +26%                                 | +26%                             | +38%                                     | +38%                            |
| Areas: heap at step 20       | +3%                       | +3%                                  | +3%                              | +4%                                      | +5%                             |
| Areas: RSS at step 20        | equal (−5%, −30 to +1)    | equal (−2%, −10 to +14)              | equal (−2%, −9 to +5)            | equal (−3%, −8 to +5)                    | equal (−3%, −16 to +6)          |
| Areas: steps 1–20, sum       | equal (−45%, −292 to +25) | equal (−3%, −144 to +58)             | equal (−9%, −148 to +58)         | equal (−3%, −145 to +50)                 | equal (+2%, −142 to +43)        |
| Areas: start plus steps 1–20 | equal (+18%, −17 to +60)  | equal (+12%, −158 to +54)            | equal (+4%, −79 to +54)          | equal (+11%, −118 to +49)                | equal (+14%, −119 to +57)       |
| Week: modules, 1 day         | +26%                      | +47%                                 | +47%                             | +49%                                     | +49%                            |
| Week: heap, 1 day            | +5%                       | +4%                                  | +4%                              | +5%                                      | +6%                             |
| Week: RSS, 1 day             | equal (−5%, −29 to +17)   | equal (−12%, −25 to +6)              | **−12% (−27 to −3)**             | equal (−3%, −18 to +11)                  | equal (−2%, −23 to +12)         |
| Week: modules, 1 week        | +26%                      | +32%                                 | +31%                             | +49%                                     | +49%                            |
| Week: heap, 1 week           | +5%                       | +3%                                  | +3%                              | +4%                                      | +5%                             |
| Week: RSS, 1 week            | equal (+8%, −32 to +27)   | equal (+3%, −15 to +14)              | equal (+2%, −11 to +20)          | equal (+0%, −59 to +31)                  | equal (+0%, −38 to +34)         |
| Week: the weekly call        | equal (−2%, −267 to +65)  | equal (−5%, −500 to +79)             | equal (−4%, −422 to +78)         | equal (+3%, −145 to +75)                 | equal (+6%, −181 to +69)        |

| Part, measure                    | Eager: Leyyo / NestJS           | Lazy: `@Lazy()` / `LazyModuleLoader` | Lazy: `scheduler.lazy` / `LazyModuleLoader` | Lazy: `lazyEntry` / `LazyModuleLoader` | Worker: `@Isolated()` / `worker_threads` | Worker: `@Isolated()` / Piscina |
| -------------------------------- | ------------------------------- | ------------------------------------ | ------------------------------------------- | -------------------------------------- | ---------------------------------------- | ------------------------------- |
| Jobs: first 200                  | equal (+20%, −88 to +72)        | equal (+23%, −153 to +79)            | equal (+27%, −134 to +79)                   | equal (+33%, −135 to +78)              | equal (+29%, −140 to +76)                | equal (+29%, −137 to +63)       |
| Jobs: modules at start           | +36%                            | +79%                                 | +79%                                        | +79%                                   | +79%                                     | +80%                            |
| Jobs: heap at start              | +8%                             | +16%                                 | +17%                                        | +16%                                   | +16%                                     | +17%                            |
| Jobs: RSS at start               | equal (+0%, −3 to +5)           | equal (+2%, −1 to +6)                | equal (+3%, +0 to +6)                       | equal (+3%, −1 to +6)                  | equal (+2%, −4 to +7)                    | equal (+5%, −1 to +8)           |
| Jobs: modules, 1 week            | +36%                            | +36%                                 | +36%                                        | +36%                                   | +58%                                     | +59%                            |
| Jobs: heap, 1 week               | +4% (+4 to +5)                  | +4%                                  | +5%                                         | +5%                                    | +7%                                      | +8% (+7 to +8)                  |
| Jobs: RSS, 1 week                | equal (+1%, −10 to +28)         | equal (+2%, −11 to +15)              | equal (+2%, −11 to +12)                     | equal (+1%, −12 to +16)                | equal (+3%, −15 to +15)                  | equal (+3%, −13 to +15)         |
| Jobs: first run of payouts       | **−5162%** (2.4 against 0.0 ms) | equal (−14%, −510 to +39)            | equal (−9%, −357 to +42)                    | equal (−8%, −385 to +42)               | equal (−14%, −374 to +75)                | equal (−27%, −381 to +51)       |
| Jobs: first run of weekly-export | equal (−8%, −391 to +86)        | equal (−11%, −576 to +46)            | equal (−14%, −649 to +49)                   | equal (−13%, −372 to +48)              | equal (+2%, −179 to +70)                 | equal (+8%, −169 to +55)        |

The other first runs (reminders, daily-report) are equal on every pair. RSS at 1 h is lower on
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

- **Time is equal on every pair**, by the rule: the medians of the first 200 favour Leyyo
  (163 against 260 ms lazy, 475 against 625 ms eager), but every pair has a slow run that makes
  the ranges overlap. Where the medians favour NestJS: the sum of the twenty first calls (442
  against 431 ms lazy, 92 against 64 ms eager), the weekly call on the lazy rows (282 against
  268 ms), most first runs of the lazy jobs (reminders, payouts, weekly-export: 18.3, 33.7 and
  117.8 ms on NestJS's lazy row against 20.3, 38.5 and 130.3 ms on Leyyo's `@Lazy()` row) and the
  first admin call on the main thread (116.7 against 135.0 ms). All of them inside the ranges.
- **Where NestJS is ahead beyond the spread:** the first run of the synchronous payouts job on the
  eager rows (0.0 against 2.4 ms: Leyyo's run writes its run records), and the RSS after a day of
  the areas on the unit row (161 against 181 MB, −12%; the `@Lazy()` row's −12% is inside the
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
  43.5 MB on NestJS). The core (`unit.ts`, a ready unit answers every later load at once) and
  NestJS's `LazyModuleLoader` (a loaded module returns its `ModuleRef`) both keep what they
  loaded, and Node.js's module cache keeps every imported file.
- **In a worker per call, the main thread gives it back, on both sides.** `@Isolated()` on Leyyo,
  a hand-written `worker_threads` worker and Piscina on NestJS all leave the main thread as it was:
  one module more on Leyyo (the file of the lazy controller that calls `isolated.entry`), none on
  NestJS; the heap after the call within 0.4 MB of the heap before it.
  Over the week, the isolated rows end at 764 modules and 30.4 MB (Leyyo) and 1,490 / 1,504
  modules and 31.7 / 32.1 MB (NestJS), against 1,488 and 2,173 on their main-thread lazy rows:
  ExcelJS and PDFKit are never on the main thread.
- **The RSS does not come back, on either side.** The process's RSS rises by 30 to 50 MB during
  an isolated call (the worker's own V8 isolate and its imports), is still there one second later,
  and grows with each later call (179 MB after five admin calls on Leyyo, 174 MB on
  `worker_threads`, 176 MB on Piscina, against 151 and 160 MB when the area is loaded once on the
  main thread). macOS's allocator keeps the freed pages for the process. In the week the isolated
  rows end with the highest RSS of the lazy rows (206 and 207 MB against 191 and 196 MB). So a
  worker per call frees the main thread's heap and module cache, which keeps later GCs small, but
  not the memory the pod is charged for, at least not within seconds on this machine; on Linux
  with glibc the result may differ and was not measured.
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
- **The run records of the memory store.** `memorySchedulerStore`, the default store of
  `@leyyo/scheduler`, keeps every run record in a `Map` with no count limit (leyyo/scheduler-mono
  `workspaces/base/src/store.ts`, lines 112–137); the only removal is `purge(before)` (lines
  207–221), which the scheduler calls after a run at most once a day for the runs older than 30
  days (`src/scheduler.ts`: `KEEP_DAYS = 30` at line 234, `_purge` at lines 2645–2660, called at
  line 2448), and never while a hook keeps the history (`keepsHistory`). It compares real time, so
  in the compressed week nothing is purged; in a real week neither. A pod on the memory store holds
  up to 30 days of run records (4,320 for a job every ten minutes) before it levels off. How much of
  the heap growth above they are was not measured.
- **`isolated` and process-only Node.js options.** `@Isolated()` starts its worker with
  `execArgv: process.execArgv` (the README of `@leyyo/core`, "Options"). Node.js refuses some
  options of a process in a worker's `execArgv` given explicitly (`ERR_WORKER_INVALID_EXEC_ARGV`),
  `--expose-gc` among them, while a worker without `execArgv` inherits them without a complaint;
  so every isolated call of a process started with `--expose-gc` fails with a 500. The preload of
  these measurements therefore takes `gc()` through V8 instead of the flag. Reported to
  leyyo/common-mono; not worked around in the application.
- **Memory given back on Linux.** The RSS after a worker is the one of macOS's allocator; glibc and
  musl (Alpine) may return freed pages sooner or later. A container with a memory limit was not
  tried.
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
