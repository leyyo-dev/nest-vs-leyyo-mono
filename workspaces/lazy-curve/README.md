# Lazy loading: where it pays

A follow-up of `workspaces/lazy` (nvl-9), which found that NestJS's `LazyModuleLoader` keeps the
area packages out of the start as well as Leyyo's units do, and that the first call to an area
costs the same on both. Lazy loading is no use when every area is loaded anyway, so this topic
calls twenty areas slowly, as a process meets them over its life: some every minute, some once a
week, some never. The same for four scheduled jobs. Part of todo nvl-68 of leyyo/common-mono; the
results are also in the README of the repository.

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

| Row                        | Where                         | How the areas load                                                                                                          |
| -------------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Leyyo, units               | `leyyo/`, `dist/main.js`      | the controllers are imported at start; each service is the entry of a unit, resolved by `catalog.resolve` on its first call |
| NestJS, eager modules      | `nest/`, `dist/eager-main.js` | one module per area, imported by the application module                                                                     |
| NestJS, `LazyModuleLoader` | `nest/`, `dist/lazy-main.js`  | the controllers sit in the application module and load their area's module with `LazyModuleLoader`                          |

## The jobs

| Job           | Pattern        | Service (package)          |
| ------------- | -------------- | -------------------------- |
| reminders     | `*/10 * * * *` | notifications (nodemailer) |
| payouts       | `0 * * * *`    | billing (stripe)           |
| daily-report  | `0 2 * * *`    | reports (pdfkit)           |
| weekly-export | `0 3 * * 1`    | admin (exceljs)            |

| Row                                       | Where                               | How the job loads its service                                                                                                                                             |
| ----------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo, job resolves a unit in `run()`     | `leyyo/`, `dist/jobs-main.js`       | `@Scheduler` of `@leyyo/scheduler`; the class is imported at start (its decorator must run), so it stays light and resolves its service from a unit                       |
| Leyyo, job imports its service            | `leyyo/`, `dist/jobs-plain-main.js` | the same job, importing its service, and the package, at the top                                                                                                          |
| Leyyo, `scheduler.lazy` (scheduler-230)   | `leyyo/`, `dist/jobs-lazy-main.js`  | the job's file is the entry of a unit and `scheduler.lazy(fqn, { pattern })` its declaration; `@Fqn @Scheduler()` without options on the class; imported by the first run |
| NestJS, `@Cron` with the service imported | `nest/`, `dist/jobs-eager-main.js`  | `@nestjs/schedule` as documented: `@Cron` on a provider method, the service injected                                                                                      |
| NestJS, `@Cron` with `LazyModuleLoader`   | `nest/`, `dist/jobs-lazy-main.js`   | the `@Cron` method loads its area's module through `LazyModuleLoader`                                                                                                     |

## Run it

```sh
node workspaces/lazy-curve/commands/curve.cjs                       # builds, 10 runs per row and pass
node workspaces/lazy-curve/commands/curve.cjs --runs 20 --no-build
node workspaces/lazy-curve/commands/curve.cjs --only steps          # or week, jobs
npm test -w @leyyo/nest-vs-leyyo-lazy-curve                         # nvl-t69 to nvl-t74
```

It prints Markdown tables and the raw numbers (every run, every step and every simulated hour) as
JSON. It needs the Node.js of `.nvmrc` and the root `npm install`.

## Method

The method of nvl-9 (`workspaces/lazy/README.md`): the built output (`tsc`, ES modules as
`nest new` 12 generates them) started as `node dist/....js` with `NODE_ENV=production`, a fresh
process per run, the rows alternating, one start per row before the runs not counted; the
modules and the heap read by the same preload, `workspaces/lazy/commands/measure.cjs`
(`module.registerHooks`, `heapUsed` after `gc()`), on every side.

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

**The compressed clock.** A simulated minute is the requests and the job runs due in it, sent one
after the other without waiting; no real time passes between them, so a week of 31,000 requests
takes a few seconds. The week starts on Wednesday 2026-11-25 00:00 UTC, so the weekly call and the
weekly job fall on hour 123. The jobs are driven, not timed by a library: Leyyo attaches
`ManualSchedulerProvider` of `@leyyo/scheduler/testing`, which times nothing, and runs each due job
with `scheduler.runDue(Job, at)`; NestJS stops the real timers of `@nestjs/schedule` after the
start and runs each due job with `fireOnTick()` of its `CronJob` (`waitForCompletion: true` on
every `@Cron`, so the call waits for the run). Both go through `src/clock.ts`, an IPC listener that
is only active under a parent with an IPC channel; its time of a run is taken inside the process.

## Results (2026-11-27)

Node.js 26.13.0, macOS arm64, Apple M3 Max; ES modules (`"type": "module"`, `module: nodenext`);
`@leyyo/core` 2.0.108, `@leyyo/server` 2.0.39, `@leyyo/scheduler` 2.0.28 (with `scheduler.lazy`,
scheduler-230); `@nestjs/core` 12.6.3 on Express, `@nestjs/schedule` 12.0.4 (cron 4.4.0); 20 fresh
processes per row and pass; median (min–max), a single value when every run gave the same.

### The step curve

Modules (app + `node_modules`), the area packages loaded, the heap after `gc()` and the latency of
that step's request. Step 0 is the start; its latency is spawn to the first 200 of `/ping`.

| Row                        | Step | Area called (package)        | Modules | Area packages | Heap    | Latency of the step |
| -------------------------- | ---- | ---------------------------- | ------- | ------------- | ------- | ------------------- |
| Leyyo, units               | 0    | start                        | 382     | 0             | 17.1 MB | 213 ms (205–246)    |
| Leyyo, units               | 1    | rentals (luxon)              | 384     | 1             | 18.0 MB | 7.2 ms (6.8–7.9)    |
| Leyyo, units               | 3    | profiles (class-transformer) | 422     | 3             | 18.4 MB | 5.7 ms (5.0–8.4)    |
| Leyyo, units               | 5    | billing (stripe)             | 755     | 5             | 23.6 MB | 31.1 ms (28.7–40.8) |
| Leyyo, units               | 10   | config (yaml)                | 1,009   | 10            | 30.5 MB | 11.7 ms (10.9–14.3) |
| Leyyo, units               | 15   | catalog (graphql)            | 1,270   | 15            | 36.9 MB | 31.7 ms (29.3–38.8) |
| Leyyo, units               | 20   | inventory (dataloader)       | 2,100   | 20            | 47.2 MB | 3.2 ms (2.6–4.1)    |
| NestJS, eager modules      | 0    | start                        | 2,577   | 20            | 45.9 MB | 512 ms (491–676)    |
| NestJS, eager modules      | 1    | rentals (luxon)              | 2,577   | 20            | 46.0 MB | 3.1 ms (2.8–5.5)    |
| NestJS, eager modules      | 3    | profiles (class-transformer) | 2,577   | 20            | 46.1 MB | 1.1 ms (0.9–1.8)    |
| NestJS, eager modules      | 5    | billing (stripe)             | 2,577   | 20            | 46.2 MB | 0.5 ms (0.3–0.7)    |
| NestJS, eager modules      | 10   | config (yaml)                | 2,579   | 20            | 47.1 MB | 2.3 ms (2.1–2.7)    |
| NestJS, eager modules      | 15   | catalog (graphql)            | 2,579   | 20            | 47.5 MB | 3.4 ms (3.2–3.8)    |
| NestJS, eager modules      | 20   | inventory (dataloader)       | 2,579   | 20            | 48.2 MB | 0.6 ms (0.5–1.5)    |
| NestJS, `LazyModuleLoader` | 0    | start                        | 864     | 0             | 18.8 MB | 238 ms (227–280)    |
| NestJS, `LazyModuleLoader` | 1    | rentals (luxon)              | 867     | 1             | 19.6 MB | 6.3 ms (5.7–7.5)    |
| NestJS, `LazyModuleLoader` | 3    | profiles (class-transformer) | 907     | 3             | 20.1 MB | 5.2 ms (4.4–6.5)    |
| NestJS, `LazyModuleLoader` | 5    | billing (stripe)             | 1,242   | 5             | 25.6 MB | 29.5 ms (26.2–39.0) |
| NestJS, `LazyModuleLoader` | 10   | config (yaml)                | 1,501   | 10            | 32.1 MB | 10.5 ms (9.3–13.6)  |
| NestJS, `LazyModuleLoader` | 15   | catalog (graphql)            | 1,767   | 15            | 38.4 MB | 29.6 ms (27.4–42.2) |
| NestJS, `LazyModuleLoader` | 20   | inventory (dataloader)       | 2,599   | 20            | 48.7 MB | 2.0 ms (1.6–3.0)    |

| Row                        | Steps 1–20, sum of the latencies | Start plus steps 1–20 |
| -------------------------- | -------------------------------- | --------------------- |
| Leyyo, units               | 358 ms (342–431)                 | 572 ms (549–660)      |
| NestJS, eager modules      | 45 ms (41–52)                    | 556 ms (534–725)      |
| NestJS, `LazyModuleLoader` | 338 ms (322–434)                 | 575 ms (553–713)      |

Step 17 (admin, exceljs) is the dearest step on both lazy rows: about 97 ms, 630 modules and 8 MB
against 12.6 ms on the eager row.

### A week of the areas

Calls in the week: rentals, coupons and billing 10,080 each; contacts, signup, reviews and
settings 168 each; profiles, reports, config and notifications 7 each; admin 1; the other eight
never. Modules and heap after `gc()` at the simulated time (169 points per run in the JSON output);
"5 days 2 h" is the last point before the weekly call of hour 123.

| Row                        | 0 h            | 1 h            | 1 day          | 5 days 2 h     | 1 week         |
| -------------------------- | -------------- | -------------- | -------------- | -------------- | -------------- |
| Leyyo, units               | 382, 17.1 MB   | 849, 26.1 MB   | 1,049, 33.6 MB | 1,049, 34.1 MB | 1,682, 42.2 MB |
| NestJS, eager modules      | 2,577, 45.9 MB | 2,577, 46.9 MB | 2,579, 48.1 MB | 2,579, 48.5 MB | 2,579, 49.2 MB |
| NestJS, `LazyModuleLoader` | 864, 18.8 MB   | 1,338, 27.5 MB | 1,542, 34.7 MB | 1,542, 35.2 MB | 2,173, 43.3 MB |

The area packages held: 0, 7, 11, 11 and 12 on both lazy rows; all 20 from the start on the eager
row. The heap of every run lay within 0.1 MB of the median at these points.

| Row                        | The weekly call (admin, exceljs), `measure.cjs` preloaded |
| -------------------------- | --------------------------------------------------------- |
| Leyyo, units               | 107.7 ms (99.8–353.0)                                     |
| NestJS, eager modules      | 12.9 ms (12.0–24.4)                                       |
| NestJS, `LazyModuleLoader` | 105.5 ms (97.3–268.7)                                     |

### A week of the jobs

Runs in the week: reminders 1,008, payouts 168, daily-report 7, weekly-export 1 (hour 123).
Modules and heap after `gc()`; the job packages held are in brackets.

| Row                                       | 0 h                | 1 h                | 1 day              | 5 days 2 h         | 1 week             |
| ----------------------------------------- | ------------------ | ------------------ | ------------------ | ------------------ | ------------------ |
| Leyyo, job resolves a unit in `run()`     | 407, 17.1 MB (0)   | 667, 22.4 MB (2)   | 719, 26.8 MB (3)   | 719, 27.9 MB (3)   | 1,352, 36.3 MB (4) |
| Leyyo, job imports its service            | 1,349, 32.6 MB (4) | 1,349, 33.3 MB (4) | 1,351, 34.3 MB (4) | 1,351, 35.3 MB (4) | 1,351, 36.2 MB (4) |
| Leyyo, `scheduler.lazy` (scheduler-230)   | 403, 17.0 MB (0)   | 665, 22.4 MB (2)   | 718, 26.8 MB (3)   | 718, 27.8 MB (3)   | 1,352, 36.3 MB (4) |
| NestJS, `@Cron` with the service imported | 1,811, 35.1 MB (4) | 1,811, 35.4 MB (4) | 1,813, 35.9 MB (4) | 1,813, 36.1 MB (4) | 1,813, 36.8 MB (4) |
| NestJS, `@Cron` with `LazyModuleLoader`   | 871, 19.7 MB (0)   | 1,133, 24.6 MB (2) | 1,186, 28.7 MB (3) | 1,186, 29.0 MB (3) | 1,817, 37.1 MB (4) |

| Row                                       | First 200 of `/ping` | First run: reminders (nodemailer) | payouts (stripe)    | daily-report (pdfkit) | weekly-export (exceljs) | weekly-export in the week, preloaded |
| ----------------------------------------- | -------------------- | --------------------------------- | ------------------- | --------------------- | ----------------------- | ------------------------------------ |
| Leyyo, job resolves a unit in `run()`     | 213 ms (206–231)     | 16.6 ms (15.9–18.2)               | 29.5 ms (27.5–34.2) | 29.1 ms (27.2–31.6)   | 102.9 ms (98.8–112.9)   | 114.9 ms (106.6–153.1)               |
| Leyyo, job imports its service            | 361 ms (350–438)     | 4.7 ms (4.3–9.0)                  | 2.0 ms (1.9–3.1)    | 4.6 ms (4.0–5.4)      | 13.4 ms (12.5–16.5)     | 13.0 ms (12.1–28.3)                  |
| Leyyo, `scheduler.lazy` (scheduler-230)   | 211 ms (206–220)     | 17.6 ms (16.5–19.3)               | 29.0 ms (28.1–32.1) | 29.6 ms (27.9–37.2)   | 103.3 ms (98.6–116.7)   | 118.0 ms (108.2–429.1)               |
| NestJS, `@Cron` with the service imported | 391 ms (380–420)     | 5.4 ms (3.3–11.3)                 | 0.0 ms (0.0–0.1)    | 4.2 ms (4.0–5.3)      | 12.9 ms (12.0–15.9)     | 13.1 ms (11.7–17.0)                  |
| NestJS, `@Cron` with `LazyModuleLoader`   | 246 ms (239–267)     | 15.2 ms (14.2–17.0)               | 28.1 ms (26.3–30.6) | 29.4 ms (27.4–31.5)   | 98.6 ms (94.7–103.2)    | 113.3 ms (107.7–148.0)               |

The payouts job is synchronous (Stripe's client is made, no call leaves the process); NestJS's
`fireOnTick` returns at once for it, Leyyo's run still writes its run records.

### What the numbers say

- **Where lazy loading pays: code a process never or seldom calls.** Over the simulated week the
  eight never-called areas are never loaded on the lazy rows: after a week NestJS with
  `LazyModuleLoader` holds 2,173 modules and 43.3 MB against 2,579 and 49.2 MB with eager modules
  (406 modules and 5.9 MB less), Leyyo 1,682 and 42.2 MB. Before the weekly call (hour 122) the
  difference is 1,037 modules and 13.3 MB on NestJS. The start is the other gain: 238 ms against
  512 ms on NestJS, 213 ms on Leyyo.
- **Where lazy catches up with eager: once (almost) everything is called.** On the step curve the
  lazy NestJS row reaches the eager row at step 18 (2,580 against 2,579 modules, 48.1 against
  48.2 MB) and passes it at steps 19 and 20 (2,599 modules, 48.7 MB against 48.2 MB): the 20 module
  files and the lazy modules' own containers. In time the three rows are equal within the spread
  of the runs: start plus the twenty first calls takes 556 ms eager (534–725), 572 ms Leyyo
  (549–660) and 575 ms lazy (553–713), a gap of about 3% inside overlapping ranges; the first calls
  alone take 338 ms lazy against 45 ms eager. Leyyo's units (2,100 modules, 47.2 MB at step 20) are
  below the eager row in modules and heap only by the framework under the areas (382 against 864
  modules at start; see `workspaces/footprint`), not by the lazy loading. A gap inside the runs'
  spread (overlapping min–max, a few percent) is counted as a tie here, both ways.
- **The first call pays.** A lazy area's first request waits for its import: 2–32 ms for the other
  areas, about 100 ms for exceljs, against 0.5–12.6 ms on the eager row. The weekly call costs
  about 106–108 ms on both lazy rows and 12.9 ms eager; the weekly job about 100 ms against 13 ms.
- **The jobs: the same picture.** A job written the plain way loads its package at start on both
  frameworks (Leyyo 1,349 modules, 32.6 MB; NestJS 1,811, 35.1 MB). A Leyyo job that resolves a
  unit in `run()`, a `scheduler.lazy` job and a NestJS `@Cron` method with `LazyModuleLoader` all
  start without them (403–407 and 871 modules) and catch up with the plain rows at the weekly run:
  after a week the lazy and the plain rows hold the same (1,352 and 1,351 modules, 36.3 and
  36.2 MB on Leyyo; 1,817 and 1,813 modules, 37.1 and 36.8 MB on NestJS). `scheduler.lazy`
  measures the same as resolving a unit in `run()`; what it adds is that the job class itself is
  not imported at start and that a run is imported only on the pod that claims it.
- **The heap grows with traffic on every row**, about 0.2–0.5 MB a simulated day here, also when
  no new module is loaded. On the plain job rows Leyyo grows 3.6 MB over the week (32.6 to
  36.2 MB) against 1.7 MB on NestJS (35.1 to 36.8 MB). Leyyo's default store,
  `memorySchedulerStore`, keeps a record of every run (1,184 here) and removes only runs older than
  30 days (see "Not measured"); that is a likely part of the difference, not separated here.

### Loaded code is never unloaded, on either side

- **Leyyo:** a unit has no unload. leyyo/common-mono `workspaces/core/src/catalog/unit.ts`, line 65:
  "Modules already evaluated stay in memory; JavaScript cannot unload them."; lines 121–124: a
  `ready` unit answers every later `load()` at once; lines 205–215: providers and targets are
  dropped (`forget`, `hide`) only when a load fails. `scheduler.lazy` says the same of a lazy job
  (leyyo/scheduler-mono `workspaces/base/src/scheduler.ts`, line 395: "Loaded code stays until the
  process ends.").
- **NestJS:** `LazyModuleLoader` caches the same way. `@nestjs/core` 12.6.3
  `injector/lazy-module-loader/lazy-module-loader.js`, lines 40–47: a module already loaded returns
  its existing `ModuleRef` from the container; `removeModules` runs only when a load fails (lines
  36–37 and 60). Under both, Node.js's module cache keeps every imported ES module and CommonJS file
  for the life of the process.
- So the weekly code stays in memory from its first call until the pod restarts (hours 123 to 168
  above, on both lazy rows). The gain of lazy loading is before the first call of an area: code
  never called, code called late (a weekly job in a pod that restarts daily never loads it in most
  of its lives), and the start of pods that restart often (deploys, autoscaling, preemptible
  nodes). It is no gain for code every pod calls soon after its start.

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
- **Latency with the preload.** The latency of the weekly area call and of the weekly job in the
  week come from processes with `measure.cjs` preloaded (a resolve hook and `gc()` every hour); the
  step curve and the jobs' first runs are timed without it and come out about 10 ms lower for exceljs.
- **Bundled output, serverless platforms, CommonJS output, other machines and Node.js versions,
  throughput under load**: as in `workspaces/lazy`.
