# The first minute, as a serverless function lives it

A process on a function platform is started by a request, answers for a while and is thrown
away; what counts is its first minute, not its week. This topic takes the twenty-area application
of `workspaces/lazy-curve` (nvl-68) and measures that minute: the request that wakes the process,
then the first 60 seconds of the traffic to the areas that are called every minute. Each row runs
as plain `node dist` and bundled into one file with esbuild. It was measured on the developer
machine (2026-12-10); the command can also run on a function-shaped machine (one vCPU, 512 MB and
1024 MB), and that was not done. Todo nvl-75 of leyyo/common-mono; it
extends the curve of nvl-68 and the cold start of nvl-14 (`workspaces/cold-start`).

Tested on 2026-12-04 with Node.js 24.22.1, `@leyyo/core` 2.0.167, `@leyyo/server` 2.0.77,
`@leyyo/server-node` 2.0.22, `@leyyo/common-http` 2.0.67, `@leyyo/security` 2.0.31;
`@nestjs/core`, `@nestjs/common` and `@nestjs/platform-express` 12.6.3; esbuild 0.28.2; the area
packages in the versions of `workspaces/lazy-curve/README.md`.

## The application and the rows

Nothing is written a second time: `leyyo/` and `nest/` build the sources of
`../lazy-curve/leyyo/src` and `../lazy-curve/nest/src` into their own `dist/` (their
`tsconfig.json` names the entries as `files`), so this topic has a build of its own and reads
nothing of lazy-curve's `dist/`. The areas, their packages and their frequencies are in
`workspaces/lazy-curve/README.md`: twenty areas, each with a controller, a service and a real npm
package; `GET /ping` touches no area.

| Row                          | Where                          | How the areas load                                                                                              |
| ---------------------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Leyyo, eager controllers     | `leyyo/`, `dist/eager-main.js` | the twenty controllers are imported at start, each injecting its service; under `/eager/...`                    |
| Leyyo, `@Lazy()` controllers | `leyyo/`, `dist/main.js`       | mounted from `leyyo.lazy.gen.ts` (`leyyo gen`); a controller, its service and package load on the first request |
| Leyyo, units (`lazyEntry`)   | `leyyo/`, `dist/units-main.js` | the controllers are imported at start; each service is a unit, taken through `lazyEntry`; under `/units/...`    |
| NestJS, eager modules        | `nest/`, `dist/eager-main.js`  | one module per area, imported by the application module                                                         |
| NestJS, `LazyModuleLoader`   | `nest/`, `dist/lazy-main.js`   | the controllers sit in the application module and load their area's module with `LazyModuleLoader`              |

Each row in two builds: **plain** (`node dist/<entry>.js`, the output of `tsc`, ES modules) and
**bundled** (`node dist-bundle/<entry>.mjs`, one file made by `commands/bundle.cjs` of the side).
NestJS runs on Express, its documented default. Both sides run with `NODE_ENV=production` and
log at the level each has by default there: Leyyo `info` as JSON lines, NestJS every level of its
console logger; the output is discarded by the measuring command.

## Run it

```sh
npm test -w @leyyo/nest-vs-leyyo-first-minute                    # nvl-t855 to nvl-t868, about 20 s
NVL_FIRST_MINUTE_FULL=1 npm test -w @leyyo/nest-vs-leyyo-first-minute   # and nvl-t869, about 2 minutes
node workspaces/first-minute/commands/measure.cjs                # the real run: builds, then measures
node workspaces/first-minute/commands/measure.cjs --quick        # about 2 minutes, proves the command; its numbers mean nothing
node workspaces/first-minute/commands/measure.cjs --no-build --only wake --rows leyyo-lazy,nest-lazy --builds bundled
```

The real run starts about 1,000 processes for the waking request (40 cells, 20 runs for the time
and 5 for the memory) and lives 70 real minutes (10 cells, 5 for the times and 2 for the memory):
the two runs of 2026-12-10 took 4,497 s and 4,493 s, 75 minutes each, after the build. `--minute-runs 3
--minute-memory-runs 1` should bring it to about 45 (not run that way). Nothing else should run on the machine beside it:
no build, no test run, no other measuring command; one application process is alive at a time.
It writes every run and every request to `results/first-minute-<date>[-suffix].json` (node
version, platform, CPU model, package versions, parameters; no host name, no user name, no
absolute path; nvl-t869) and prints the tables of "Results" as Markdown. Disk: the bundles, 52 MB
in `leyyo/dist-bundle` and `nest/dist-bundle` (git-ignored); nothing is written to the temporary
folder; the results file of a real run stays under 2 MB.

### On a function-shaped machine

One vCPU and 512 MB or 1024 MB, as a container limit; Linux arm64 on the developer machine's
Docker. The repository is mounted read-only with the build made on the host (every package of
these rows is plain JavaScript; esbuild is only needed for the build), the results folder
read-write:

```sh
npm run build -w @leyyo/nest-vs-leyyo-first-minute-leyyo -w @leyyo/nest-vs-leyyo-first-minute-nest
mkdir -p workspaces/first-minute/results
docker run --rm --cpus=1 --memory=512m -v "$PWD":/repo:ro \
  -v "$PWD/workspaces/first-minute/results":/repo/workspaces/first-minute/results \
  -w /repo node:24 node workspaces/first-minute/commands/measure.cjs --no-build --suffix linux-1cpu-512m
# and once more with --memory=1024m --suffix linux-1cpu-1024m
```

In the container the command reads the RSS from `/proc/<pid>/status` instead of `ps`, and writes
the limits (`memory.max`, `cpu.max` of the cgroup) and the cgroup's `memory.current` at every
point of the minute into the results file. The measuring command shares the one vCPU with the
application it measures; its client sleeps between the requests, but the retries of the waking
request (every 2 ms) take a share of that CPU while the process starts.

## Method

The method of `workspaces/lazy` and `workspaces/lazy-curve`: built output, a fresh process per
run, the rows alternating from run to run, median (min–max); the comparisons are (Nest − Leyyo) /
Nest of the medians, positive when Leyyo is lower, and "equal" where the min–max ranges of the
two rows overlap, whatever the medians say. Eager is compared with eager and lazy with lazy.

1. **The waking request.** The command spawns a fresh process and asks one route until it
   answers 200; a refused connection is asked again 2 ms later. The time runs from just before
   the spawn to the end of that answer, so it holds the start of Node.js, the imports, the start
   of the framework, the listen and the request. Four first requests: `/ping` (no area), rentals
   (luxon, light), billing (stripe, heavy) and admin (exceljs, the heaviest). A first pass with
   nothing preloaded gives the time, and the RSS read from outside the process right after the
   answer; a second pass with `../lazy/commands/measure.cjs` preloaded gives the modules, the
   area packages loaded and the heap after a full collection.
2. **The first minute, in real time.** A fresh process is woken by rentals. From that answer on
   the three per-minute areas of lazy-curve (coupons, billing, rentals, in turn) are asked at 10
   requests a second (`--rate`) on one kept-alive connection, one request at a time, until 60 s
   after the spawn: about 600 requests. At 1, 10, 30 and 60 s after the spawn the command notes
   the requests answered, the time spent answering (the waking request, spawn to answer, plus the
   time of every later request: what a platform bills as duration, without its own overhead), p50
   and p99 of the later requests so far, and the RSS from outside. A second pass with the preload
   gives the modules and the heap after a full collection at the same points. No clock is
   compressed here: the 60 seconds are 60 seconds, with the timers, the garbage collector and
   the JIT of a real minute.
3. **Plain against bundled.** Each row against itself, (plain − bundled) / plain.

The rate of 10 requests a second is this topic's reading of "the per-minute traffic" for one
instance of a function; it is a parameter, and the todo line does not fix it.

## What the suite asserts

Facts that do not depend on the clock (`suite/test/first-minute.test.ts`); equal on both sides
unless the row says otherwise.

| Fact                                                                                                                                           | Leyyo                                                          | NestJS                                                                       | Test               |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------ |
| A fresh process answers rentals, billing or admin as its first request with 200, plain                                                         | all three rows                                                 | both rows                                                                    | nvl-t855           |
| The same from the one-file bundle                                                                                                              | all three rows                                                 | both rows                                                                    | nvl-t856           |
| After the waking request a lazy row holds the package of that area and no other of the twenty; an eager row all twenty                         | `@Lazy()` and units: 1; eager: 20                              | `LazyModuleLoader`: 1; eager: 20                                             | nvl-t857           |
| Log lines written up to the first answer (`/ping`), at the defaults of production                                                              | 4 on every row                                                 | 45 lazy, 65 eager (a line per module and per route)                          | nvl-t858           |
| After the minute's traffic (300 requests) a lazy row holds luxon, nanoid and stripe, and no module is loaded after the first call of each area | `@Lazy()` and units                                            | `LazyModuleLoader`                                                           | nvl-t859           |
| An eager row loads no module after its waking request                                                                                          | eager                                                          | eager                                                                        | nvl-t860           |
| The heap after 300 requests stays under 1.5 times the heap after the first six                                                                 | all three rows                                                 | both rows                                                                    | nvl-t861           |
| The RSS after the waking request and 300 requests stays under 512 MB, plain and bundled (read by `ps` on the machine of the run)               | all three rows                                                 | both rows                                                                    | nvl-t862           |
| A bundle is one file: after rentals and admin the process has loaded no file of `node_modules`                                                 | all three rows                                                 | both rows                                                                    | nvl-t863           |
| Without the data files of pdfkit beside the bundle                                                                                             | lazy rows: `/reports` 500, the rest 200; eager: no start       | the same                                                                     | nvl-t864           |
| A bundle made without `keepNames`                                                                                                              | `@Lazy()` and units: `/ping` 200, every area 500; eager: works | works; its log names the classes as esbuild renamed them (`PingController2`) | nvl-t865, nvl-t866 |
| A bundle made without a list of `external` packages                                                                                            | builds (the list is empty)                                     | does not build: 9 errors, `Could not resolve "mqtt"` the first               | nvl-t867           |
| A bundle made without the `createRequire` banner                                                                                               | starts, answers rentals; admin 500                             | stops at its start                                                           | nvl-t868           |

The messages:

- **Leyyo without `keepNames`** (nvl-t865). The process starts, logs nothing unusual and answers
  `/ping`; the first request to any area is answered with 500
  `{"name":"leyyo.core.InternalError","message":"Internal error",...}` and the log says
  `leyyo.core.unit.entry-missing`: "Unit velo.shop.RentalsController.lazy lists
  velo.shop.RentalsController, but its module defines no target with that FQN; give the target
  its FQN at definition (e.g. @Fqn)" (on the units row: "Unit velo.shop.RentalsUnit lists
  velo.shop.RentalsService, ..."). The class has its `@Fqn`; `tsc` emits a decorated class as an
  inner `var RentalsController = class {`, esbuild renames that variable to `RentalsController2`
  and the class takes its name from it, and `@Fqn(FQN)` takes the name of the class. The message does not name the bundler or
  `keepNames`, and nothing fails at the build or at the start. The READMEs of `@leyyo/core` and of
  the `@leyyo/server` packages name the `createRequire` banner for a bundle of one's own, not
  `keepNames`. Known since nvl-9 (`workspaces/lazy`); unchanged on `@leyyo/core` 2.0.167.
- **NestJS without `keepNames`** (nvl-t866): it works. Its log lines carry the renamed classes:
  `LOG [_RoutesResolver] PingController2 {/ping}:`, `LOG [_InstanceLoader] AppModule2
dependencies initialized`.
- **NestJS without the `external` list** (nvl-t867): `Build failed with 9 errors:` ...
  `ERROR: Could not resolve "mqtt"`, `"@nats-io/transport-node"`, `"amqplib"`,
  `"amqp-connection-manager"` (from `@nestjs/microservices`) and `"@nestjs/platform-socket.io"`
  (from `@nestjs/websockets`). Which packages fail depends on what is installed: this checkout
  has `ioredis` and `@grpc/*` from other topics, so three of the eight listed names would
  resolve here; an application without `@nestjs/microservices` and `@nestjs/websockets` installed
  was not tried.
- **Without the banner** (nvl-t868): NestJS stops at its start with `ERROR [PackageLoader] No
driver (HTTP) has been selected. In order to use the default driver, please, install the
"@nestjs/platform-express" package`, which is installed and inside the bundle; the cause is
  Express's `require` of a built-in of Node.js. Leyyo starts and answers rentals; the first
  request to admin is answered with 500, `leyyo.http.lazy-load-failed`, caused by `Dynamic
require of "..." is not supported`. NestJS fails earlier, at the start, with a message that
  points the wrong way; Leyyo fails later, at the first request that needs a CommonJS package
  with a `require` of a built-in, with the cause in the log.

## What each side writes

The application, counted in `../lazy-curve` (files and lines without blanks and comments; the
entry, `ping`, the area controllers, modules or unit list, and the twenty services, which are the
same on both sides):

| Row                          | Files | Lines | Generated                                              |
| ---------------------------- | ----- | ----- | ------------------------------------------------------ |
| Leyyo, eager controllers     | 43    | 659   |                                                        |
| Leyyo, `@Lazy()` controllers | 43    | 660   | `leyyo.lazy.gen.ts`, 272 lines, written by `leyyo gen` |
| Leyyo, units (`lazyEntry`)   | 44    | 722   |                                                        |
| NestJS, eager modules        | 43    | 514   |                                                        |
| NestJS, `LazyModuleLoader`   | 63    | 614   |                                                        |

To be bundled, each side writes one script and nothing in the application:

| Side   | File                        | Lines | What it holds beyond `bundle`, `platform: 'node'`, `format: 'esm'`                                  |
| ------ | --------------------------- | ----- | --------------------------------------------------------------------------------------------------- |
| Leyyo  | `leyyo/commands/bundle.cjs` | 26    | `keepNames: true`; the `createRequire` banner; the data files of pdfkit copied                      |
| NestJS | `nest/commands/bundle.cjs`  | 36    | `external`: eight optional packages of NestJS; the `createRequire` banner; the data files of pdfkit |

The banner and the data files are the same lines on both sides and belong to the packages
(Express, exceljs, pdfkit), not to a framework. The bundles of these versions: Leyyo 9.3 MB
(eager), 10.2 MB (`@Lazy()`, with the jobs and the isolated controllers of its generated
records) and 9.8 MB (units); NestJS 10.9 MB (eager) and 11.4 MB (lazy, with
`@nestjs/microservices` and `@nestjs/websockets`, which `@nestjs/core` requires when they are
installed). No code splitting: the areas of a lazy row are in the one file, wrapped by esbuild so
that they run on their first import, but read at the start.

## Results

The tables below are printed by `commands/measure.cjs`; the suite does not assert them.

### On the developer machine

Measured on 2026-12-10 with `node workspaces/first-minute/commands/measure.cjs`, the whole command
in one run of 4,493 s (75 minutes). The versions are in the first line below and in the results
file (`@leyyo/core` 2.0.170, `@leyyo/server` 2.0.82, `@leyyo/server-node` 2.0.25; the suite was
last run with the versions at the head of this page). It is the second run of that day: the first
ran on `@leyyo/core` 2.0.168 and `@leyyo/server` 2.0.78 with the same NestJS packages, and its
tables and its results file (same name, written over) are in the history of this repository.
"Against the first run of the day" under "What the numbers say" has what moved.

The conditions, as they were: the machine was busy. Its load average was about 12 when the
command started and about 6 when it ended, on 16 CPUs, from other programs running beside it
(about 4 and 5 in the first run). It is one run on one machine: 20 processes per cell for the
waking request, 5 minutes per row for the times of the first minute and 2 for its modules and
heap. The ranges are wider than in the first run on both sides: single waking requests of 432 to
1,200 ms in cells whose median is 197 to 532 ms, and single minutes of one row that differ by a
factor of two in the time of a request. So most comparisons of this run are "equal" by the rule,
the ranges say more than the medians, and a comparison whose range ends at `+1`, `−0` or `−1` is
one run away from the other reading.

Node.js 24.22.1, darwin arm64, Apple M3 Max, 16 CPUs; `@leyyo/core` 2.0.170, `@leyyo/server` 2.0.82; `@nestjs/core` 12.6.3 on Express; esbuild 0.28.2; 20 fresh processes per cell for the waking request and 5 more for the memory; 5 minutes per row for the times and 2 more for the memory, 10 requests a second; median (min–max), a single value when every run gave the same.

#### The packages

| Row                          | Bundle                       | Size    |
| ---------------------------- | ---------------------------- | ------- |
| Leyyo, eager controllers     | `dist-bundle/eager-main.mjs` | 9.3 MB  |
| Leyyo, `@Lazy()` controllers | `dist-bundle/main.mjs`       | 10.2 MB |
| Leyyo, units (`lazyEntry`)   | `dist-bundle/units-main.mjs` | 9.8 MB  |
| NestJS, eager modules        | `dist-bundle/eager-main.mjs` | 10.9 MB |
| NestJS, `LazyModuleLoader`   | `dist-bundle/lazy-main.mjs`  | 11.4 MB |

| Side   | Written to be bundled       | Files | Lines |
| ------ | --------------------------- | ----- | ----- |
| Leyyo  | `leyyo/commands/bundle.cjs` | 1     | 26    |
| NestJS | `nest/commands/bundle.cjs`  | 1     | 36    |

#### The waking request, plain `node dist`: spawn to the answer

| Row                          | `/ping` (no area) | rentals (luxon)  | billing (stripe) | admin (exceljs)    |
| ---------------------------- | ----------------- | ---------------- | ---------------- | ------------------ |
| Leyyo, eager controllers     | 446 ms (395–670)  | 431 ms (403–589) | 429 ms (392–521) | 443 ms (404–461)   |
| Leyyo, `@Lazy()` controllers | 147 ms (137–192)  | 157 ms (145–168) | 185 ms (174–219) | 264 ms (238–306)   |
| Leyyo, units (`lazyEntry`)   | 158 ms (147–174)  | 166 ms (153–173) | 193 ms (178–207) | 274 ms (251–294)   |
| NestJS, eager modules        | 510 ms (465–549)  | 505 ms (468–544) | 507 ms (462–666) | 532 ms (477–1,200) |
| NestJS, `LazyModuleLoader`   | 225 ms (201–352)  | 225 ms (205–243) | 254 ms (227–266) | 323 ms (290–339)   |

#### After the waking request, plain `node dist`: memory

Modules loaded, area packages of the twenty, heap after a full collection, RSS from outside the process (medians).

| Row                          | `/ping` (no area)          | rentals (luxon)            | billing (stripe)           | admin (exceljs)            |
| ---------------------------- | -------------------------- | -------------------------- | -------------------------- | -------------------------- |
| Leyyo, eager controllers     | 1,921, 20, 43.9 MB, 182 MB | 1,921, 20, 44.0 MB, 182 MB | 1,921, 20, 44.2 MB, 182 MB | 1,921, 20, 44.7 MB, 186 MB |
| Leyyo, `@Lazy()` controllers | 147, 0, 16.3 MB, 108 MB    | 150, 1, 17.3 MB, 111 MB    | 368, 1, 19.7 MB, 124 MB    | 820, 1, 25.4 MB, 130 MB    |
| Leyyo, units (`lazyEntry`)   | 167, 0, 17.2 MB, 110 MB    | 169, 1, 18.0 MB, 111 MB    | 387, 1, 20.3 MB, 123 MB    | 839, 1, 26.1 MB, 132 MB    |
| NestJS, eager modules        | 2,579, 20, 46.9 MB, 184 MB | 2,579, 20, 47.0 MB, 185 MB | 2,579, 20, 46.9 MB, 184 MB | 2,579, 20, 47.6 MB, 190 MB |
| NestJS, `LazyModuleLoader`   | 866, 0, 19.2 MB, 110 MB    | 869, 1, 20.0 MB, 111 MB    | 1,087, 1, 22.4 MB, 121 MB  | 1,497, 1, 27.7 MB, 141 MB  |

#### The waking request, bundled, one file: spawn to the answer

| Row                          | `/ping` (no area) | rentals (luxon)  | billing (stripe) | admin (exceljs)  |
| ---------------------------- | ----------------- | ---------------- | ---------------- | ---------------- |
| Leyyo, eager controllers     | 262 ms (243–286)  | 263 ms (245–280) | 263 ms (246–273) | 273 ms (258–285) |
| Leyyo, `@Lazy()` controllers | 198 ms (183–220)  | 201 ms (189–209) | 204 ms (189–223) | 232 ms (215–243) |
| Leyyo, units (`lazyEntry`)   | 198 ms (184–265)  | 201 ms (187–513) | 203 ms (190–361) | 232 ms (217–265) |
| NestJS, eager modules        | 281 ms (263–483)  | 283 ms (265–660) | 280 ms (263–554) | 293 ms (274–556) |
| NestJS, `LazyModuleLoader`   | 194 ms (181–292)  | 197 ms (186–432) | 198 ms (188–325) | 225 ms (209–433) |

#### After the waking request, bundled, one file: memory

Heap after a full collection, RSS from outside the process (medians); a bundle is one file, so its module count says nothing.

| Row                          | `/ping` (no area) | rentals (luxon) | billing (stripe) | admin (exceljs) |
| ---------------------------- | ----------------- | --------------- | ---------------- | --------------- |
| Leyyo, eager controllers     | 30.7 MB, 182 MB   | 30.8 MB, 183 MB | 31.0 MB, 183 MB  | 31.4 MB, 186 MB |
| Leyyo, `@Lazy()` controllers | 17.9 MB, 144 MB   | 18.4 MB, 145 MB | 19.0 MB, 146 MB  | 22.6 MB, 153 MB |
| Leyyo, units (`lazyEntry`)   | 18.3 MB, 150 MB   | 18.6 MB, 149 MB | 19.3 MB, 150 MB  | 22.8 MB, 155 MB |
| NestJS, eager modules        | 31.4 MB, 173 MB   | 31.5 MB, 176 MB | 31.5 MB, 174 MB  | 32.1 MB, 181 MB |
| NestJS, `LazyModuleLoader`   | 19.5 MB, 144 MB   | 19.8 MB, 146 MB | 20.3 MB, 145 MB  | 23.1 MB, 154 MB |

#### The waking request, like with like

| Build, first request                 | Eager: Leyyo / NestJS                  | Lazy: `@Lazy()` / `LazyModuleLoader`  | Lazy: units / `LazyModuleLoader`       |
| ------------------------------------ | -------------------------------------- | ------------------------------------- | -------------------------------------- |
| plain `node dist`, `/ping` (no area) | equal (+13%, −44 to +28): 446 / 510 ms | +35% (+5 to +61): 147 / 225 ms        | +30% (+14 to +58): 158 / 225 ms        |
| plain `node dist`, rentals (luxon)   | equal (+15%, −26 to +26): 431 / 505 ms | +30% (+18 to +40): 157 / 225 ms       | +27% (+16 to +37): 166 / 225 ms        |
| plain `node dist`, billing (stripe)  | equal (+15%, −13 to +41): 429 / 507 ms | +27% (+3 to +35): 185 / 254 ms        | +24% (+9 to +33): 193 / 254 ms         |
| plain `node dist`, admin (exceljs)   | +17% (+3 to +66): 443 / 532 ms         | equal (+18%, −6 to +30): 264 / 323 ms | equal (+15%, −1 to +26): 274 / 323 ms  |
| bundled, one file, `/ping` (no area) | equal (+7%, −9 to +50): 262 / 281 ms   | equal (−2%, −22 to +37): 198 / 194 ms | equal (−2%, −46 to +37): 198 / 194 ms  |
| bundled, one file, rentals (luxon)   | equal (+7%, −6 to +63): 263 / 283 ms   | equal (−2%, −12 to +56): 201 / 197 ms | equal (−2%, −176 to +57): 201 / 197 ms |
| bundled, one file, billing (stripe)  | equal (+6%, −4 to +56): 263 / 280 ms   | equal (−3%, −19 to +42): 204 / 198 ms | equal (−2%, −92 to +42): 203 / 198 ms  |
| bundled, one file, admin (exceljs)   | equal (+7%, −4 to +54): 273 / 293 ms   | equal (−3%, −16 to +50): 232 / 225 ms | equal (−3%, −27 to +50): 232 / 225 ms  |

#### Plain against bundled, each row against itself

(plain − bundled) / plain of the medians, positive when the bundle is faster.

| Row                          | `/ping` (no area)                      | rentals (luxon)                         | billing (stripe)                       | admin (exceljs)                        |
| ---------------------------- | -------------------------------------- | --------------------------------------- | -------------------------------------- | -------------------------------------- |
| Leyyo, eager controllers     | +41% (+28 to +64): 446 → 262 ms        | +39% (+31 to +58): 431 → 263 ms         | +39% (+30 to +53): 429 → 263 ms        | +38% (+30 to +44): 443 → 273 ms        |
| Leyyo, `@Lazy()` controllers | equal (−34%, −61 to +4): 147 → 198 ms  | −28% (−44 to −13): 157 → 201 ms         | equal (−10%, −28 to +13): 185 → 204 ms | equal (+12%, −2 to +30): 264 → 232 ms  |
| Leyyo, units (`lazyEntry`)   | −25% (−81 to −6): 158 → 198 ms         | −22% (−234 to −8): 166 → 201 ms         | equal (−5%, −102 to +8): 193 → 203 ms  | equal (+15%, −5 to +26): 274 → 232 ms  |
| NestJS, eager modules        | equal (+45%, −4 to +52): 510 → 281 ms  | equal (+44%, −41 to +51): 505 → 283 ms  | equal (+45%, −20 to +61): 507 → 280 ms | equal (+45%, −17 to +77): 532 → 293 ms |
| NestJS, `LazyModuleLoader`   | equal (+14%, −45 to +49): 225 → 194 ms | equal (+13%, −111 to +23): 225 → 197 ms | equal (+22%, −43 to +30): 254 → 198 ms | equal (+30%, −50 to +38): 323 → 225 ms |

#### The first minute, plain `node dist`

| Row                          | After the spawn | Requests answered | Time answering, the waking request included | p50 of the later requests | p99                      | Modules, area packages | Heap after `gc()` | RSS              |
| ---------------------------- | --------------- | ----------------- | ------------------------------------------- | ------------------------- | ------------------------ | ---------------------- | ----------------- | ---------------- |
| Leyyo, eager controllers     | 1 s             | 3                 | 774 ms (435–936)                            | 3.05 ms (2.53–5.85)       | 4.17 ms (3.15–11.47)     | 1,921, 20              | 44.4 MB           | 179 MB (177–180) |
|                              | 10 s            | 93                | 904 ms (658–1,094)                          | 1.45 ms (0.84–2.38)       | 4.85 ms (1.85–9.11)      | 1,921, 20              | 45.0 MB           | 182 MB (180–183) |
|                              | 30 s            | 293               | 1,156 ms (1,119–1,413)                      | 1.37 ms (0.82–2.28)       | 4.25 ms (3.23–5.31)      | 1,921, 20              | 45.4 MB           | 196 MB (194–197) |
|                              | 60 s            | 593               | 1,702 ms (1,533–1,889)                      | 1.49 ms (0.81–1.84)       | 4.00 ms (3.63–5.03)      | 1,921, 20              | 45.8 MB           | 211 MB (201–213) |
| Leyyo, `@Lazy()` controllers | 1 s             | 8                 | 324 ms (212–349)                            | 3.54 ms (1.09–4.89)       | 100.28 ms (35.19–109.84) | 375, 3                 | 21.1 MB           | 115 MB (113–117) |
|                              | 10 s            | 98                | 403 ms (324–471)                            | 0.93 ms (0.79–1.86)       | 11.39 ms (6.49–15.07)    | 375, 3                 | 21.6 MB           | 118 MB (117–120) |
|                              | 30 s            | 298               | 800 ms (588–898)                            | 1.73 ms (1.02–2.05)       | 4.11 ms (3.81–5.12)      | 375, 3                 | 21.9 MB           | 127 MB (125–128) |
|                              | 60 s            | 598               | 1,195 ms (1,007–1,360)                      | 1.19 ms (0.87–1.94)       | 4.07 ms (3.81–5.07)      | 375, 3                 | 22.3 MB           | 136 MB (120–144) |
| Leyyo, units (`lazyEntry`)   | 1 s             | 9                 | 306 ms (223–319)                            | 2.23 ms (1.17–4.61)       | 71.26 ms (28.40–89.33)   | 392, 3                 | 21.6 MB           | 117 MB (115–119) |
|                              | 10 s            | 99                | 453 ms (352–546)                            | 1.62 ms (1.13–2.67)       | 8.23 ms (5.33–10.07)     | 392, 3                 | 22.1 MB           | 124 MB (123–127) |
|                              | 30 s            | 299               | 802 ms (670–843)                            | 1.55 ms (1.38–1.78)       | 3.96 ms (3.62–5.23)      | 392, 3                 | 22.5 MB           | 133 MB (132–136) |
|                              | 60 s            | 599               | 1,301 ms (1,008–1,374)                      | 1.51 ms (1.02–1.74)       | 3.96 ms (3.85–4.95)      | 392, 3                 | 22.9 MB           | 150 MB (141–154) |
| NestJS, eager modules        | 1 s             | 1                 | 1,059 ms (716–1,068)                        | 1.15 ms                   | 1.25 ms                  | 2,579, 20              | 46.9 MB           | 186 MB (180–188) |
|                              | 10 s            | 90                | 1,181 ms (806–1,206)                        | 1.17 ms (0.67–1.66)       | 3.13 ms (2.62–3.76)      | 2,579, 20              | 47.4 MB           | 189 MB (182–197) |
|                              | 30 s            | 290               | 1,439 ms (1,033–1,537)                      | 1.25 ms (0.75–1.73)       | 3.20 ms (2.69–3.86)      | 2,579, 20              | 47.6 MB           | 190 MB (183–199) |
|                              | 60 s            | 590               | 1,783 ms (1,245–2,034)                      | 1.11 ms (0.69–1.73)       | 2.95 ms (2.76–3.58)      | 2,579, 20              | 47.9 MB           | 197 MB (192–207) |
| NestJS, `LazyModuleLoader`   | 1 s             | 8                 | 302 ms (286–535)                            | 1.71 ms (1.28–3.53)       | 44.65 ms (32.39–64.67)   | 1,094, 3               | 23.5 MB           | 124 MB (121–124) |
|                              | 10 s            | 98                | 447 ms (392–691)                            | 1.69 ms (0.96–2.47)       | 6.85 ms (4.58–10.78)     | 1,094, 3               | 23.9 MB           | 125 MB (123–125) |
|                              | 30 s            | 298               | 857 ms (644–935)                            | 1.65 ms (1.07–2.07)       | 4.30 ms (2.89–4.98)      | 1,094, 3               | 24.1 MB           | 135 MB (103–135) |
|                              | 60 s            | 598               | 1,308 ms (1,017–1,432)                      | 1.12 ms (1.08–1.89)       | 3.73 ms (3.51–4.55)      | 1,094, 3               | 24.3 MB           | 146 MB (108–146) |

#### The first minute, bundled, one file

| Row                          | After the spawn | Requests answered | Time answering, the waking request included | p50 of the later requests | p99                   | Modules, area packages | Heap after `gc()` | RSS              |
| ---------------------------- | --------------- | ----------------- | ------------------------------------------- | ------------------------- | --------------------- | ---------------------- | ----------------- | ---------------- |
| Leyyo, eager controllers     | 1 s             | 8                 | 289 ms (280–304)                            | 1.76 ms (1.21–3.78)       | 3.06 ms (2.86–7.90)   | –                      | 31.4 MB           | 188 MB (185–190) |
|                              | 10 s            | 98                | 407 ms (364–469)                            | 0.99 ms (0.80–1.89)       | 4.18 ms (3.09–5.70)   | –                      | 31.9 MB           | 192 MB (189–194) |
|                              | 30 s            | 298               | 676 ms (585–855)                            | 0.96 ms (0.77–1.99)       | 3.83 ms (3.55–4.33)   | –                      | 32.3 MB           | 197 MB (195–198) |
|                              | 60 s            | 598               | 1,130 ms (983–1,375)                        | 1.03 ms (0.79–1.88)       | 3.67 ms (3.40–4.38)   | –                      | 32.5 MB           | 210 MB (156–214) |
| Leyyo, `@Lazy()` controllers | 1 s             | 8                 | 234 ms (218–253)                            | 1.89 ms (1.24–3.85)       | 10.71 ms (7.77–16.06) | –                      | 19.8 MB           | 148 MB (145–152) |
|                              | 10 s            | 98                | 382 ms (340–423)                            | 1.88 ms (1.05–2.22)       | 5.07 ms (3.15–5.57)   | –                      | 20.4 MB           | 151 MB (150–156) |
|                              | 30 s            | 298               | 664 ms (572–737)                            | 1.49 ms (0.82–1.59)       | 4.08 ms (3.75–5.96)   | –                      | 20.8 MB           | 154 MB (152–158) |
|                              | 60 s            | 598               | 962 ms (896–1,292)                          | 0.88 ms (0.79–1.75)       | 3.70 ms (3.19–4.32)   | –                      | 21.1 MB           | 167 MB (164–170) |
| Leyyo, units (`lazyEntry`)   | 1 s             | 8                 | 243 ms (223–256)                            | 3.55 ms (1.18–4.07)       | 9.42 ms (6.12–15.02)  | –                      | 19.9 MB           | 150 MB (147–151) |
|                              | 10 s            | 98                | 378 ms (303–439)                            | 0.96 ms (0.84–2.40)       | 5.11 ms (2.78–7.87)   | –                      | 20.5 MB           | 153 MB (150–154) |
|                              | 30 s            | 298               | 685 ms (496–843)                            | 1.10 ms (0.79–2.17)       | 4.52 ms (3.86–5.22)   | –                      | 20.8 MB           | 154 MB (104–157) |
|                              | 60 s            | 598               | 947 ms (790–1,324)                          | 0.80 ms (0.75–1.73)       | 4.15 ms (3.80–4.34)   | –                      | 21.3 MB           | 166 MB (124–172) |
| NestJS, eager modules        | 1 s             | 8                 | 298 ms (296–312)                            | 0.92 ms (0.83–2.26)       | 1.39 ms (1.23–4.05)   | –                      | 31.7 MB           | 175 MB (174–181) |
|                              | 10 s            | 98                | 370 ms (357–465)                            | 0.66 ms (0.57–1.67)       | 2.81 ms (1.45–3.90)   | –                      | 32.0 MB           | 177 MB (175–182) |
|                              | 30 s            | 298               | 610 ms (512–773)                            | 0.69 ms (0.59–1.49)       | 2.80 ms (2.45–3.97)   | –                      | 32.2 MB           | 180 MB (178–184) |
|                              | 60 s            | 598               | 936 ms (780–1,239)                          | 0.71 ms (0.62–1.47)       | 3.38 ms (2.74–4.86)   | –                      | 32.4 MB           | 179 MB (79–190)  |
| NestJS, `LazyModuleLoader`   | 1 s             | 8                 | 225 ms (211–239)                            | 1.68 ms (1.04–2.34)       | 5.23 ms (5.13–12.14)  | –                      | 20.8 MB           | 146 MB (135–147) |
|                              | 10 s            | 98                | 326 ms (274–431)                            | 1.07 ms (0.69–2.09)       | 3.12 ms (2.08–4.90)   | –                      | 21.2 MB           | 148 MB (136–149) |
|                              | 30 s            | 298               | 546 ms (454–827)                            | 0.92 ms (0.70–1.97)       | 3.61 ms (2.35–3.74)   | –                      | 21.4 MB           | 154 MB (143–155) |
|                              | 60 s            | 598               | 845 ms (688–1,232)                          | 0.97 ms (0.62–1.64)       | 3.21 ms (2.31–3.66)   | –                      | 21.7 MB           | 167 MB (106–168) |

#### The first minute, like with like

| Build, measure (Leyyo / NestJS; ms, MB)         | Eager: Leyyo / NestJS                  | Lazy: `@Lazy()` / `LazyModuleLoader`   | Lazy: units / `LazyModuleLoader`       |
| ----------------------------------------------- | -------------------------------------- | -------------------------------------- | -------------------------------------- |
| plain `node dist`, the waking request (rentals) | equal (+27%, −31 to +62): 769 / 1059   | +18% (+12 to +64): 203 / 248           | +20% (+11 to +62): 198 / 248           |
| plain `node dist`, time answering at 1 s        | equal (+27%, −31 to +59): 774 / 1059   | equal (−7%, −22 to +60): 324 / 302     | equal (−1%, −11 to +58): 306 / 302     |
| plain `node dist`, time answering at 10 s       | equal (+23%, −36 to +45): 904 / 1181   | equal (+10%, −20 to +53): 403 / 447    | equal (−1%, −39 to +49): 453 / 447     |
| plain `node dist`, time answering at 30 s       | equal (+20%, −37 to +27): 1156 / 1439  | equal (+7%, −39 to +37): 800 / 857     | equal (+6%, −31 to +28): 802 / 857     |
| plain `node dist`, time answering at 60 s       | equal (+5%, −52 to +25): 1702 / 1783   | equal (+9%, −34 to +30): 1195 / 1308   | equal (+1%, −35 to +30): 1301 / 1308   |
| plain `node dist`, p50 at 60 s                  | equal (−35%, −166 to +53): 1.49 / 1.10 | equal (−7%, −79 to +54): 1.19 / 1.12   | equal (−36%, −61 to +46): 1.51 / 1.12  |
| plain `node dist`, p99 at 60 s                  | −36% (−82 to −1): 4.00 / 2.95          | equal (−9%, −45 to +16): 4.07 / 3.73   | equal (−6%, −41 to +15): 3.96 / 3.73   |
| plain `node dist`, heap at 60 s                 | +4%: 45.8 / 47.9                       | +8%: 22.3 / 24.3                       | +6%: 22.9 / 24.3                       |
| plain `node dist`, RSS at 1 s                   | equal (+4%, −0 to +6): 179 / 186       | +7% (+3 to +9): 115 / 124              | +5% (+1 to +8): 117 / 124              |
| plain `node dist`, RSS at 60 s                  | equal (−7%, −11 to +3): 211 / 197      | equal (+7%, −34 to +18): 136 / 146     | equal (−3%, −43 to +3): 150 / 146      |
| bundled, one file, the waking request (rentals) | +6% (+4 to +8): 273 / 291              | equal (−5%, −10 to +6): 214 / 203      | equal (−4%, −10 to +2): 212 / 203      |
| bundled, one file, time answering at 1 s        | equal (+3%, −2 to +10): 289 / 298      | equal (−4%, −20 to +9): 234 / 225      | equal (−8%, −21 to +6): 243 / 225      |
| bundled, one file, time answering at 10 s       | equal (−10%, −31 to +22): 407 / 370    | equal (−17%, −54 to +21): 382 / 326    | equal (−16%, −60 to +30): 378 / 326    |
| bundled, one file, time answering at 30 s       | equal (−11%, −67 to +24): 676 / 610    | equal (−22%, −62 to +31): 664 / 546    | equal (−26%, −86 to +40): 685 / 546    |
| bundled, one file, time answering at 60 s       | equal (−21%, −76 to +21): 1130 / 936   | equal (−14%, −88 to +27): 962 / 845    | equal (−12%, −92 to +36): 947 / 845    |
| bundled, one file, p50 at 60 s                  | equal (−44%, −206 to +47): 1.03 / 0.71 | equal (+10%, −185 to +52): 0.88 / 0.97 | equal (+18%, −181 to +54): 0.80 / 0.97 |
| bundled, one file, p99 at 60 s                  | equal (−9%, −60 to +30): 3.67 / 3.38   | equal (−15%, −87 to +13): 3.70 / 3.21  | −29% (−88 to −4): 4.14 / 3.21          |
| bundled, one file, heap at 60 s                 | −0%: 32.5 / 32.4                       | +3%: 21.1 / 21.7                       | +2%: 21.3 / 21.7                       |
| bundled, one file, RSS at 1 s                   | −7% (−9 to −2): 188 / 175              | equal (−2%, −12 to +1): 148 / 146      | equal (−3%, −12 to −0): 150 / 146      |
| bundled, one file, RSS at 60 s                  | equal (−18%, −170 to +18): 210 / 179   | equal (−0%, −60 to +2): 167 / 167      | equal (+0%, −61 to +26): 166 / 167     |

Every run and every request: `results/first-minute-2026-12-10.json`.

### One vCPU, 512 MB and 1024 MB

Not run. The command of "On a function-shaped machine" was written and read, not executed (no
container was started in this work). There is no number for a limited machine on this page, and
the tables above say nothing about one vCPU: there the measuring command shares the processor with
the application, and 512 MB is a real limit where the developer machine had none.

### What the numbers say

Each sentence is a row of the tables above. "Lower by" is in the unit of the table; the
percentages are the tables' own, (Nest − Leyyo) / Nest of the medians. "Equal" is the rule of
"Method": the ranges of the two rows overlap; where the medians still differ, the sentence says
by how much and on which side.

- **The waking request, plain `node dist`: Leyyo's medians are lower in all twelve comparisons,
  and it is ahead by the rule in seven.** Eager against eager: 429 to 446 ms against 505 to
  532 ms, 64 to 89 ms (13 to 17%) less; ahead on admin (443 against 532 ms, 404–461 against
  477–1,200), equal on `/ping`, rentals and billing, where Leyyo's slowest runs (521 to 670 ms)
  reach past NestJS's fastest (462 to 468 ms). `@Lazy()` against `LazyModuleLoader`: ahead on
  `/ping` (147 against 225 ms; 78 ms, 35%), rentals (157 against 225 ms; 68 ms, 30%) and billing
  (185 against 254 ms; 69 ms, 27%); equal on admin (264 against 323 ms; 59 ms, 18%), where one of
  the 20 Leyyo runs took 306 ms, the next slowest 284 ms, and NestJS's fastest 290 ms. Units
  against `LazyModuleLoader`: ahead on the same three, by 59 to 67 ms (24 to 30%); equal on admin
  (274 against 323 ms; 49 ms, 15%), where the ranges overlap by 4 ms (251–294 and 290–339).
- **The waking request, bundled: equal in all twelve comparisons.** Eager: Leyyo's medians are 17
  to 20 ms lower (262 to 273 ms against 280 to 293 ms). Lazy: NestJS's medians are 4 to 7 ms lower
  (194 to 225 ms against 198 to 232 ms for `@Lazy()` and for units). The ranges overlap in every
  cell, so neither is ahead.
- **What bundling does to a row.** Leyyo's eager row gains 166 to 184 ms (38 to 41%), the ranges
  apart on all four first requests. NestJS's eager row has medians 222 to 239 ms lower (44 to
  45%) and is "equal" by the rule on all four: one or two of its 20 bundled runs in each cell took
  483 to 660 ms, longer than its fastest plain run (462 to 477 ms). NestJS's lazy row has medians
  28 to 98 ms lower from the bundle (13 to 30%) and is equal on all four the same way (its slowest
  bundled runs took 292 to 433 ms). Leyyo's lazy rows get slower on a light first request:
  `@Lazy()` 157 → 201 ms on rentals, units 158 → 198 ms on `/ping` and 166 → 201 ms on rentals;
  `@Lazy()` on `/ping`, 147 → 198 ms, is equal by one run (a plain run of 192 ms; the next
  slowest took 156 ms and the fastest bundled one 183 ms). They are equal on billing (185 →
  204 ms, 193 → 203 ms) and on admin, where the medians are 32 and 42 ms lower from the bundle
  (264 → 232 ms, 274 → 232 ms). A bundle is read whole at the start, whatever the first request
  needs ("What each side writes"). So the fastest waking request of the run is Leyyo's `@Lazy()`
  row as plain files (147 ms on `/ping`), and bundling removes Leyyo's lead over NestJS on the
  lazy rows: 15 to 35% plain, equal with NestJS's medians lower when bundled.
- **Memory after the waking request** (medians; the command prints no range here). Plain: Leyyo's
  heap is 1.6 to 3.0 MB lower in every cell and it has loaded fewer modules (147 against 866 on
  `/ping` lazy, 1,921 against 2,579 eager); the RSS of the eager rows is 2 to 4 MB lower on Leyyo
  (182 to 186 MB against 184 to 190 MB); the RSS of the lazy rows is within 3 MB of each other on
  `/ping`, rentals and billing, and 9 to 11 MB lower on Leyyo on admin (130 and 132 MB against
  141 MB). Bundled: Leyyo's heap is 0.3 to 1.6 MB lower; the RSS of the eager rows is 5 to 9 MB
  lower on NestJS (173 to 181 MB against 182 to 186 MB); `@Lazy()` is within 1 MB of NestJS's
  lazy row (144 to 153 MB against 144 to 154 MB) and units 1 to 6 MB above it (149 to 155 MB). On
  both sides a lazy row has a higher RSS bundled than plain (`/ping`: Leyyo 108 → 144 MB, NestJS
  110 → 144 MB).
- **The first minute, plain: equal at every point.** Time answering, eager: 774 against 1,059 ms
  at 1 s, 904 against 1,181 ms at 10 s, 1,156 against 1,439 ms at 30 s and 1,702 against 1,783 ms
  at 60 s; Leyyo's medians are 81 to 285 ms lower and the ranges overlap at every point (435–936
  against 716–1,068 at 1 s). Lazy: 324 (`@Lazy()`) and 306 ms (units) against 302 ms at 1 s, the
  medians within 57 ms of each other up to 30 s, and 1,195 and 1,301 against 1,308 ms at 60 s. The
  waking request of these runs: equal eager (769 against 1,059 ms; the five minutes woke in 402 to
  936 ms and in 714 to 1,068 ms), Leyyo ahead lazy (203 and 198 against 248 ms, 18% and 20%).
  Summed from the results file (median of the five runs), the about 595 requests after the waking
  one took 962 ms (eager), 992 ms (`@Lazy()`) and 1,089 ms (units) on Leyyo against 715 ms (eager)
  and 850 ms (lazy) on NestJS, 247, 142 and 239 ms more; single minutes took 600 to 1,196 ms on
  Leyyo and 532 to 1,184 ms on NestJS, so these ranges overlap too.
- **The first minute, bundled: equal at every point, NestJS's medians lower from 10 s on.** Time
  answering at 1 s: 289 against 298 ms eager (Leyyo's median 9 ms lower), 234 and 243 against
  225 ms lazy (NestJS's 9 and 18 ms lower). NestJS's medians are lower by 37, 56 and 52 ms at 10 s
  (370 against 407 ms eager, 326 against 382 and 378 ms lazy), by 66, 118 and 139 ms at 30 s and by
  194, 117 and 102 ms at 60 s (21%, 14%, 12%): 936 against 1,130 ms eager, 845 against 962 and
  947 ms lazy. The ranges at 60 s: 983–1,375, 896–1,292 and 790–1,324 ms on Leyyo, 780–1,239 and
  688–1,232 ms on NestJS. The waking request of these runs: Leyyo ahead eager by 18 ms (273
  against 291 ms, range +4 to +8), equal lazy (214 and 212 against 203 ms). The later requests,
  summed as above: 857, 755 and 735 ms on Leyyo against 645 and 642 ms on NestJS, 212, 113 and
  93 ms more; single minutes 581 to 1,109 ms against 490 to 1,020 ms.
- **A request after the first: equal by the rule in all six comparisons, Leyyo's median higher in
  four.** p50 of the later requests over the minute: 1.49, 1.19 and 1.51 ms against 1.11 ms
  (eager) and 1.12 ms (lazy) plain; 1.03, 0.88 and 0.80 ms against 0.71 ms and 0.97 ms bundled.
  Leyyo's median is 0.07 to 0.39 ms higher in four comparisons and 0.09 and 0.17 ms lower in two
  (the bundled lazy rows), on a route that answers in about a millisecond, timed by a client on
  the same machine. The five minutes of a row do not agree with each other in this run: their p50
  is 0.75 to 1.94 ms on the Leyyo rows and 0.62 to 1.89 ms on the NestJS rows, and the fastest
  minute of each row 0.75 to 1.02 ms against 0.62 to 1.08 ms. A difference of some tenths of a
  millisecond cannot be read from that, in either direction. p99 at 60 s: NestJS lower against
  eager plain (2.95 against 4.00 ms, the range ending at −1) and against units bundled (3.21
  against 4.15 ms, ending at −4); equal in the other four, with NestJS's median 0.23 to 1.05 ms
  lower in all six.
- **The first call of an area.** On the lazy rows it is the p99 at 1 s, and equal: plain 100 ms
  (`@Lazy()`) and 71 ms (units) against 45 ms, the ranges 28–110 and 32–65 ms; the first call of
  billing, which loads stripe, took 30 to 116 ms in the ten Leyyo minutes and 34 to 67 ms in the
  five of NestJS (the results file). Bundled: 10.7 and 9.4 ms against 5.2 ms, the ranges 6.1–16.1
  and 5.1–12.1 ms. On the eager rows nothing is left to load; there the first call of billing
  took 2.9 to 8.0 ms on Leyyo (median 3.1 ms) against 0.8 to 3.9 ms on NestJS (median 1.2 ms)
  bundled, and 2.9 to 11.6 ms (3.2 ms) against 0.9 to 4.0 ms (1.0 ms) plain (the results file; in
  the table it is the p99 at 1 s of the bundled rows, 3.06 against 1.39 ms). The ranges overlap;
  Leyyo's median is 1.9 and 2.2 ms higher.
- **Memory over the minute.** Heap at 60 s (two runs): plain 1.4 to 2.1 MB lower on Leyyo (45.8
  against 47.9 MB eager, 22.3 and 22.9 against 24.3 MB lazy); bundled 0.1 MB lower on NestJS eager
  (32.4 against 32.5 MB) and 0.4 to 0.6 MB lower on Leyyo lazy. RSS, plain: at 1 s equal eager
  (179 against 186 MB, the range ending at −0) and 9 and 7 MB lower on Leyyo lazy (115 and 117
  against 124 MB); at 60 s equal in all three (211 against 197 MB eager; 136 and 150 against
  146 MB lazy). RSS, bundled: at 1 s 13 MB lower on NestJS eager (175 against 188 MB) and equal
  lazy (146 against 148 and 150 MB); at 60 s equal in all three (179 against 210 MB eager; 167
  against 167 and 166 MB lazy). By the medians the RSS grows over the minute on every row, by 16
  to 33 MB on Leyyo and by 4 to 22 MB on NestJS; the largest value in the tables is 214 MB. In
  single minutes of this run the RSS fell during the minute, on both sides (NestJS eager,
  bundled: 184 MB at 30 s and 79 MB at 60 s; Leyyo units, bundled: 153 MB at 10 s and 104 MB at
  30 s); these are the low ends of the ranges at 30 s and 60 s. The first run showed no such fall
  on any row; the cause was not looked into.
- **The plain waking request is slower in the minute part than in the waking part**, on both
  sides, by an amount that is not the same from minute to minute, and the comparison above depends
  on which one is read. Rentals as the first request, waking part → minute part (medians): Leyyo
  eager 431 → 769 ms, `@Lazy()` 157 → 203 ms, units 166 → 198 ms; NestJS eager 505 → 1,059 ms,
  `LazyModuleLoader` 225 → 248 ms. Bundled the two parts agree within 13 ms on every row (263 →
  273, 201 → 214, 201 → 212, 283 → 291, 197 → 203 ms). In the waking part the same build starts
  again within seconds; in the minute part about every ten minutes. The single minutes: Leyyo
  eager 402, 715, 769, 933 and 936 ms; NestJS eager 714 ms and four of 1,041 to 1,068 ms; NestJS
  lazy four of 240 to 251 ms and one of 458 ms. In the first run NestJS's lazy row woke in 353 to
  403 ms in all five minutes, and that run read the difference as a cost per module the row
  loads; this run does not carry that reading (23 ms more for the 869 modules of NestJS's lazy
  row, 338 ms for the 1,921 of Leyyo's eager row). The cause was not looked into. Leyyo's plain
  lead in the minute part follows it: 18% on `@Lazy()` here against 30% in the waking part, where
  the first run had 49% against 30%.
- **Requests answered**: 590 to 599 of the 600 a minute could hold; the difference between the
  rows is the length of the waking request, after which the traffic starts.
- **Against the first run of the day** (`@leyyo/core` 2.0.168, `@leyyo/server` 2.0.78; a load
  average of 4 to 5). The NestJS rows ran on the same packages both times, so what they moved by
  is what a second run moves by on this machine: the medians of the waking request by 0 to 13 ms,
  the RSS after it by 0 to 3 MB, the heap by 0.1 MB or less; in the minute part the time
  answering at 60 s by 13 to 136 ms, the p50 by 0.03 to 0.28 ms, the p99 at 60 s by 0.6 to 1.2 ms
  (upwards) and the plain waking request of the lazy row by 140 ms (388 → 248 ms).
  - Unchanged on Leyyo, inside that: the medians of the waking request, plain and bundled (1 ms
    higher in one cell, 3 to 13 ms lower in the other 23); the RSS after the waking request of the
    plain lazy rows and of units bundled (within 3 MB); the time answering as plain files; the p99.
  - Moved by more than the NestJS rows: the RSS of Leyyo's eager row after the waking request, 7 to
    11 MB lower in all eight cells (189 to 196 MB → 182 to 186 MB plain, 193 to 196 MB → 182 to 186
    MB bundled), and of `@Lazy()` bundled, 5 to 6 MB lower. The heap after the waking request, 0.1
    to 0.2 MB higher in every cell, with four more modules loaded in every plain cell (NestJS: 0.1
    MB or less, the same modules). The first call of billing on Leyyo's eager row from a bundle: 7.1
    to 9.3 ms in all five minutes then, 2.9 to 4.4 ms in four of five now (median 7.7 → 3.1 ms;
    NestJS 1.4 → 1.2 ms). The first call of billing on the plain lazy rows: about 64 ms on all three
    rows then; 100 and 71 ms on Leyyo and 45 ms on NestJS now, with ranges of 28 to 110 ms.
  - Not settled by this run: the time of a request after the first. In the first run the p50 was
    1.47 to 1.52 ms on Leyyo against 0.99 to 1.19 ms on NestJS with the ranges apart in all six
    comparisons, and from a bundle NestJS was ahead in time answering from 10 s on (313 to 321 ms,
    35 to 37%, at 60 s). In this run Leyyo's bundled medians are lower than then (p50 1.50 to 1.52
    ms → 0.80 to 1.03 ms; time answering at 60 s 1,180 to 1,242 ms → 947 to 1,130 ms) where NestJS's
    moved less (0.99 and 1.00 ms → 0.71 and 0.97 ms; 923 and 867 ms → 936 and 845 ms), and every
    comparison is equal. But the minutes of one bundled NestJS row differ by more than that within
    this run (p50 0.62 to 1.64 ms, time answering 688 to 1,239 ms), so the run does not say whether
    the difference of the first run is smaller, gone or hidden. A run on an idle machine would.

### What the numbers do not say

- **Not a platform's cold start.** The time starts at the spawn of `node` on a machine that has
  the files in its page cache. A function platform adds the download and the unpacking of the
  package, the start of its sandbox and its runtime, and bills its own init; none of that is
  here, and a larger package costs more there than it does here.
- **An HTTP server, not a handler.** Both sides listen on a port and are asked over HTTP, as a
  container on Cloud Run or a Lambda behind a web adapter is; the handler adapters
  (`@leyyo/server-aws`, `@codegenie/serverless-express` for NestJS) are not in the rows.
- **One instance, one request at a time.** No concurrency, no second instance, no throughput.
- **The 1 s point** falls into or right after the start; when the waking request itself takes
  longer than a second, the point is read as soon as it is answered (`takenAtMs` in the results
  file).
- **p99** of a minute's 600 requests is its sixth slowest request; at 1 s it is the slowest of a
  handful. On a lazy row the first call of coupons and of billing are among them.
- **The module counts** of a bundle say nothing (one file) and are left out; the heap is the main
  thread's after a full collection, the RSS the process's.

## Where NestJS is ahead or equal

- **Equal:** every row answers the light, the heavy and the heaviest first request from a fresh
  process, plain and bundled (nvl-t855, nvl-t856); the lazy rows of both sides load the one
  package of the waking area and the three of the minute, and nothing after (nvl-t857, nvl-t859);
  the eager rows of both hold all twenty (nvl-t860); heap and RSS stay bounded on both (nvl-t861,
  nvl-t862); both need the same banner and the same data files (nvl-t864, nvl-t868).
- **NestJS ahead: bundling without `keepNames`.** The NestJS bundles work as esbuild makes them
  by default; Leyyo's lazy rows build, start and then answer every area with 500 (nvl-t865,
  nvl-t866).
- **NestJS ahead: lines of application code.** 514 lines eager and 614 lazy, against 659, 660
  and 722 on Leyyo; the lazy row has more files (63 against 43).
- **NestJS ahead: a missing banner shows at the start**, not at the first request that needs it
  (nvl-t868), though with a message that names the wrong cause.
- **Leyyo ahead** on what is not time: no `external` list to keep (nvl-t867), 4 log lines up to
  the first answer against 45 and 65 (nvl-t858), a bundle script of 26 lines against 36, and
  bundles about 1.2 to 1.6 MB smaller.
- **Equal, timed:** the waking request from a bundle, in all twelve comparisons (eager: Leyyo's
  medians 17 to 20 ms lower; lazy: NestJS's 4 to 7 ms lower); the plain waking request of the
  eager rows on `/ping`, rentals and billing (Leyyo's medians 64 to 78 ms lower) and of the lazy
  rows on admin (Leyyo's 59 and 49 ms lower); the time answering at 1, 10, 30 and 60 s, plain and
  bundled, in all 24 comparisons; the p50 of a request after the first in all six; the p99 at 60 s
  in four of six; the first call of an area, lazy and eager; the RSS at 60 s in all six, and at
  1 s on the plain eager rows and the bundled lazy rows.
- **NestJS ahead: the p99 at 60 s** against the plain eager row (2.95 against 4.00 ms) and against
  units bundled (3.21 against 4.15 ms); its median is 0.23 to 1.05 ms lower in all six.
- **NestJS ahead: the RSS of the eager row from a bundle**, 13 MB at 1 s (175 against 188 MB,
  ranges apart) and 5 to 9 MB after the waking request (medians).
- **NestJS ahead: what bundling does to a lazy row.** Leyyo's lazy rows wake 35 to 44 ms later
  from a bundle in three of the four light cells (ranges apart) and 51 ms later by the medians in
  the fourth; NestJS's lazy row gets slower in none, and its medians are 28 to 98 ms lower from
  the bundle (equal by the rule).
- **NestJS's medians lower, inside overlapping ranges:** the time answering from a bundle from
  10 s on (37 to 56 ms at 10 s; 102 to 194 ms, 12 to 21%, at 60 s; ahead by the rule in the first
  run of the day, by 313 to 321 ms at 60 s); the p50 of a request after the first in four of six
  comparisons (0.07 to 0.39 ms; lower on Leyyo by 0.09 and 0.17 ms in the other two); the first
  call of billing (56 and 27 ms plain lazy, 5.5 and 4.2 ms bundled lazy, 1.9 and 2.2 ms eager).
- **Leyyo ahead, timed:** the waking request as plain `node dist` on seven of twelve comparisons
  (89 ms eager on admin; 68 to 78 ms `@Lazy()` and 59 to 67 ms units on `/ping`, rentals and
  billing), with its medians lower in the other five; the waking request of the minute part on the
  plain lazy rows (203 and 198 against 248 ms) and on the bundled eager row (273 against 291 ms);
  the heap as plain files (1.4 to 3.0 MB); the RSS of the plain lazy rows at 1 s (7 and 9 MB).
  Leyyo's medians are lower, inside overlapping ranges, in the time answering of the plain eager
  row at every point (81 to 285 ms).

## Findings against Leyyo

From the two runs of 2026-12-10 (one run each; the first on `@leyyo/core` 2.0.168 and
`@leyyo/server` 2.0.78 with a load average of 4 to 5, the second on 2.0.170 and 2.0.82 with one of
10 to 6; "What the numbers say" has the rows of the second and what moved). None of them was
looked into: the command measures from outside and does not say where the time or the memory
goes.

1. **A request after the first: longer than on NestJS in the first run, not settled by the
   second.** First run: p50 1.47 to 1.52 ms against 0.99 to 1.19 ms, the ranges apart in all six
   comparisons. Second run: equal by the rule in all six; Leyyo's median 0.07 to 0.39 ms higher
   in four and 0.09 and 0.17 ms lower in two; the about 595 later requests of a minute take, by
   the medians, 142 to 247 ms more plain and 93 to 212 ms more bundled (156 to 275 ms and 310 to
   333 ms in the first run), with ranges that overlap. The minutes of one row differ by a factor
   of two in the second run on both sides, so it neither confirms nor clears the finding.
2. **From a bundle, Leyyo was behind in time answering from 10 s on** in the first run (313 to
   321 ms, 35 to 37%, at 60 s). In the second the comparison is equal at every point; NestJS's
   medians are 37 to 56 ms lower at 10 s and 102 to 194 ms (12 to 21%) at 60 s. It follows
   finding 1 and is open with it.
3. **As plain files, the lead of the waking request did not outlast the minute** in the first
   run (equal at 60 s, NestJS's median 130 ms lower on the eager row). In the second the plain
   comparison is equal at every point from 1 s on, with Leyyo's medians lower at 60 s by 81 ms
   (eager), 113 ms (`@Lazy()`) and 7 ms (units).
4. **Bundling makes Leyyo's lazy rows wake later on a light first request**, in both runs:
   `@Lazy()` 157 → 201 ms on rentals; units 158 → 198 ms on `/ping` and 166 → 201 ms on rentals;
   `@Lazy()` 147 → 198 ms on `/ping`, equal by one run. NestJS's lazy row does not get slower,
   and from a bundle its medians are 4 to 7 ms below Leyyo's (equal by the rule).
5. **RSS.** After the waking request from a bundle NestJS's eager row is 5 to 9 MB lower (13 to
   18 MB in the first run) and its lazy row 1 to 6 MB lower than units; `@Lazy()` is within 1 MB
   of it. As plain files Leyyo's eager row is now 2 to 4 MB lower than NestJS's (3 to 6 MB higher
   in the first run). At 1 s of the minute NestJS's bundled eager row is 13 MB lower; at 60 s all
   six comparisons are equal in the second run (NestJS lower by 4 to 24 MB on every row in the
   first). Over the minute Leyyo's RSS grows by 16 to 33 MB, NestJS's by 4 to 22 MB (medians); the
   heap after a collection grows by 1.1 to 1.4 MB on Leyyo and by 0.7 to 1.0 MB on NestJS, so most
   of that growth is outside the collected heap.
6. **The first call of an area on the eager row**: 2.9 to 8.0 ms (median 3.1 ms) for the first
   call of billing from a bundle against 0.8 to 3.9 ms (median 1.2 ms) on NestJS's eager row, and
   2.9 to 11.6 ms (3.2 ms) against 0.9 to 4.0 ms (1.0 ms) plain, with every module loaded at the
   start; the ranges overlap. In the first run it was 7.1 to 9.3 ms against 0.8 to 2.0 ms from a
   bundle, the ranges apart.
7. **A bundle without `keepNames`** answers every area of the lazy rows with 500 and a message
   that does not name the cause (nvl-t865, "What the suite asserts"); not timed, listed here so
   the list is whole.

## Not measured

- **A real function platform**: AWS Lambda's init and SnapStart, Cloud Run, Azure Functions; the
  Lambda runtime emulator of leyyo's container catalog was not started (no container may be
  started in this work).
- **The function-shaped machine by the author of this topic**: the Docker command above was
  written and read, not run; the Linux paths of the command (`/proc`, the cgroup files) follow
  `workspaces/lazy-curve/commands/curve.cjs` and were not executed.
- **NestJS on Fastify** (`@nestjs/platform-fastify`), the common community choice for a faster
  start: no row; lazy-curve has no Fastify entry and this topic writes no application code.
- **Other bundlers**: `nest build --builder webpack`, which the serverless page of the NestJS
  documentation uses, and esbuild with `splitting`; minified bundles (Leyyo would need
  `keepNames` there too).
- **CommonJS output, other Node.js versions, amd64, a cold page cache.**
- **The jobs and the worker rows of lazy-curve** (`@Isolated()`, `worker_threads`, Piscina): a
  function's first minute has no weekly job.
- **Other rates and mixes**: one rate (10 requests a second) and the three per-minute areas; a
  minute that meets an hourly or a daily area was not run.
