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
the three runs of 2026-12-10 took 4,485 to 4,497 s, 75 minutes each, after the build. `--minute-runs 3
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
in one run of 4,485 s (75 minutes). The versions are in the first line below and in the results file
(`@leyyo/core` 2.0.175, `@leyyo/server` 2.0.86, `@leyyo/server-node` 2.0.25; the suite was last run
with the versions at the head of this page). It is the third run of that day, each on newer Leyyo
packages and the same NestJS packages; the results file has the same name each time and was written
over, and the tables and the results file of the run before this one (`@leyyo/core` 2.0.170,
`@leyyo/server` 2.0.82) are in the history of this repository. The numbers below are this run's; the
run before is named where a reading changed.

The conditions, as they were: the machine was not idle. Its load average was about 6 when the
command started and about 4.5 when it ended, on 16 CPUs, from other programs running beside it
(about 12 and 6 in the run before). It is one run on one machine: 20 processes per cell for the
waking request, 5 minutes per row for the times of the first minute and 2 for its modules and heap.
How even it is, read from the single runs in the results file:

- **The waking request.** Most cells are tight: the 20 runs of a plain `@Lazy()` cell lie within 14
  to 34 ms. Single runs stand far out in seven cells: 322, 444 and 640 ms on the plain units row
  (rentals, billing, admin; the next slowest runs took 173, 224 and 319 ms), 911 and 1,134 ms
  (`/ping`), 1,031 ms (rentals) and 814 ms (billing) on NestJS's plain eager row (the next slowest:
  529 to 568 ms), and 402 ms on NestJS's bundled eager row (admin; the next slowest: 307 ms). A
  range holds every run, so each of these decides "equal" in the comparisons it touches; the reading
  below names them.
- **The first minute.** Five minutes per row are few, and they do not agree with each other. The
  time of a request after the first (p50 over the minute) is 1.43 to 2.85 ms in 28 of Leyyo's 30
  minutes and 0.78 and 0.86 ms in the other two (units plain, eager bundled); NestJS's 20 minutes
  lie between 0.93 and 1.88 ms. The plain waking request of NestJS's eager row falls in two groups
  (515 and 650 ms; 953, 957 and 1,001 ms), and one of Leyyo's eager minutes woke in 833 ms where the
  other four took 390 to 454 ms. No verdict is drawn below from a row that rests on one of these.

So a comparison of this run is read by its ranges first, a difference of medians inside overlapping
ranges is said as that, and a comparison whose range ends at `+0`, `−0` or `−1` is one run away from
the other reading.

Node.js 24.22.1, darwin arm64, Apple M3 Max, 16 CPUs; `@leyyo/core` 2.0.175, `@leyyo/server` 2.0.86; `@nestjs/core` 12.6.3 on Express; esbuild 0.28.2; 20 fresh processes per cell for the waking request and 5 more for the memory; 5 minutes per row for the times and 2 more for the memory, 10 requests a second; median (min–max), a single value when every run gave the same.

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

| Row                          | `/ping` (no area)  | rentals (luxon)    | billing (stripe) | admin (exceljs)  |
| ---------------------------- | ------------------ | ------------------ | ---------------- | ---------------- |
| Leyyo, eager controllers     | 422 ms (403–479)   | 421 ms (391–453)   | 420 ms (396–449) | 429 ms (409–467) |
| Leyyo, `@Lazy()` controllers | 143 ms (139–153)   | 150 ms (145–163)   | 178 ms (168–194) | 249 ms (238–272) |
| Leyyo, units (`lazyEntry`)   | 153 ms (146–193)   | 159 ms (154–322)   | 185 ms (178–444) | 263 ms (247–640) |
| NestJS, eager modules        | 492 ms (465–1,134) | 488 ms (450–1,031) | 500 ms (468–814) | 516 ms (465–541) |
| NestJS, `LazyModuleLoader`   | 219 ms (199–286)   | 223 ms (209–280)   | 249 ms (228–274) | 316 ms (290–349) |

#### After the waking request, plain `node dist`: memory

Modules loaded, area packages of the twenty, heap after a full collection, RSS from outside the process (medians).

| Row                          | `/ping` (no area)          | rentals (luxon)            | billing (stripe)           | admin (exceljs)            |
| ---------------------------- | -------------------------- | -------------------------- | -------------------------- | -------------------------- |
| Leyyo, eager controllers     | 1,921, 20, 44.0 MB, 179 MB | 1,921, 20, 44.0 MB, 179 MB | 1,921, 20, 44.2 MB, 179 MB | 1,921, 20, 44.7 MB, 184 MB |
| Leyyo, `@Lazy()` controllers | 147, 0, 16.3 MB, 108 MB    | 150, 1, 17.4 MB, 110 MB    | 368, 1, 19.7 MB, 122 MB    | 820, 1, 25.4 MB, 130 MB    |
| Leyyo, units (`lazyEntry`)   | 167, 0, 17.2 MB, 109 MB    | 169, 1, 18.1 MB, 111 MB    | 387, 1, 20.4 MB, 121 MB    | 839, 1, 26.1 MB, 131 MB    |
| NestJS, eager modules        | 2,579, 20, 46.9 MB, 183 MB | 2,579, 20, 47.0 MB, 183 MB | 2,579, 20, 46.9 MB, 184 MB | 2,579, 20, 47.6 MB, 189 MB |
| NestJS, `LazyModuleLoader`   | 866, 0, 19.2 MB, 109 MB    | 869, 1, 20.0 MB, 111 MB    | 1,087, 1, 22.4 MB, 120 MB  | 1,497, 1, 27.7 MB, 140 MB  |

#### The waking request, bundled, one file: spawn to the answer

| Row                          | `/ping` (no area) | rentals (luxon)  | billing (stripe) | admin (exceljs)  |
| ---------------------------- | ----------------- | ---------------- | ---------------- | ---------------- |
| Leyyo, eager controllers     | 253 ms (243–274)  | 257 ms (245–286) | 257 ms (243–279) | 265 ms (254–294) |
| Leyyo, `@Lazy()` controllers | 189 ms (182–206)  | 193 ms (188–208) | 194 ms (186–210) | 221 ms (213–279) |
| Leyyo, units (`lazyEntry`)   | 190 ms (180–198)  | 194 ms (185–210) | 193 ms (187–209) | 219 ms (214–256) |
| NestJS, eager modules        | 269 ms (260–294)  | 270 ms (262–293) | 269 ms (260–283) | 285 ms (273–402) |
| NestJS, `LazyModuleLoader`   | 192 ms (178–218)  | 195 ms (184–216) | 193 ms (184–217) | 219 ms (205–284) |

#### After the waking request, bundled, one file: memory

Heap after a full collection, RSS from outside the process (medians); a bundle is one file, so its module count says nothing.

| Row                          | `/ping` (no area) | rentals (luxon) | billing (stripe) | admin (exceljs) |
| ---------------------------- | ----------------- | --------------- | ---------------- | --------------- |
| Leyyo, eager controllers     | 30.7 MB, 183 MB   | 30.8 MB, 184 MB | 31.0 MB, 183 MB  | 31.5 MB, 187 MB |
| Leyyo, `@Lazy()` controllers | 17.9 MB, 144 MB   | 18.4 MB, 145 MB | 19.1 MB, 144 MB  | 22.6 MB, 152 MB |
| Leyyo, units (`lazyEntry`)   | 18.3 MB, 149 MB   | 18.6 MB, 149 MB | 19.3 MB, 150 MB  | 22.8 MB, 157 MB |
| NestJS, eager modules        | 31.4 MB, 174 MB   | 31.5 MB, 175 MB | 31.4 MB, 175 MB  | 32.2 MB, 181 MB |
| NestJS, `LazyModuleLoader`   | 19.5 MB, 145 MB   | 19.8 MB, 146 MB | 20.3 MB, 144 MB  | 23.1 MB, 154 MB |

#### The waking request, like with like

| Build, first request                 | Eager: Leyyo / NestJS                 | Lazy: `@Lazy()` / `LazyModuleLoader`  | Lazy: units / `LazyModuleLoader`        |
| ------------------------------------ | ------------------------------------- | ------------------------------------- | --------------------------------------- |
| plain `node dist`, `/ping` (no area) | equal (+14%, −3 to +64): 422 / 492 ms | +35% (+23 to +51): 143 / 219 ms       | +30% (+3 to +49): 153 / 219 ms          |
| plain `node dist`, rentals (luxon)   | equal (+14%, −1 to +62): 421 / 488 ms | +33% (+22 to +48): 150 / 223 ms       | equal (+29%, −54 to +45): 159 / 223 ms  |
| plain `node dist`, billing (stripe)  | +16% (+4 to +51): 420 / 500 ms        | +29% (+15 to +39): 178 / 249 ms       | equal (+26%, −95 to +35): 185 / 249 ms  |
| plain `node dist`, admin (exceljs)   | equal (+17%, −0 to +24): 429 / 516 ms | +21% (+6 to +32): 249 / 316 ms        | equal (+17%, −121 to +29): 263 / 316 ms |
| bundled, one file, `/ping` (no area) | equal (+6%, −6 to +17): 253 / 269 ms  | equal (+1%, −16 to +17): 189 / 192 ms | equal (+1%, −11 to +18): 190 / 192 ms   |
| bundled, one file, rentals (luxon)   | equal (+5%, −9 to +16): 257 / 270 ms  | equal (+1%, −13 to +13): 193 / 195 ms | equal (+0%, −14 to +14): 194 / 195 ms   |
| bundled, one file, billing (stripe)  | equal (+5%, −7 to +14): 257 / 269 ms  | equal (−1%, −14 to +14): 194 / 193 ms | equal (−0%, −14 to +14): 193 / 193 ms   |
| bundled, one file, admin (exceljs)   | equal (+7%, −8 to +37): 265 / 285 ms  | equal (−1%, −36 to +25): 221 / 219 ms | equal (−0%, −25 to +24): 219 / 219 ms   |

#### Plain against bundled, each row against itself

(plain − bundled) / plain of the medians, positive when the bundle is faster.

| Row                          | `/ping` (no area)                     | rentals (luxon)                        | billing (stripe)                      | admin (exceljs)                        |
| ---------------------------- | ------------------------------------- | -------------------------------------- | ------------------------------------- | -------------------------------------- |
| Leyyo, eager controllers     | +40% (+32 to +49): 422 → 253 ms       | +39% (+27 to +46): 421 → 257 ms        | +39% (+30 to +46): 420 → 257 ms       | +38% (+28 to +46): 429 → 265 ms        |
| Leyyo, `@Lazy()` controllers | −32% (−49 to −19): 143 → 189 ms       | −29% (−44 to −15): 150 → 193 ms        | equal (−9%, −25 to +4): 178 → 194 ms  | equal (+11%, −17 to +22): 249 → 221 ms |
| Leyyo, units (`lazyEntry`)   | equal (−24%, −36 to +7): 153 → 190 ms | equal (−23%, −36 to +43): 159 → 194 ms | equal (−5%, −17 to +58): 185 → 193 ms | equal (+17%, −4 to +67): 263 → 219 ms  |
| NestJS, eager modules        | +45% (+37 to +77): 492 → 269 ms       | +45% (+35 to +75): 488 → 270 ms        | +46% (+40 to +68): 500 → 269 ms       | +45% (+13 to +49): 516 → 285 ms        |
| NestJS, `LazyModuleLoader`   | equal (+12%, −9 to +38): 219 → 192 ms | equal (+12%, −3 to +34): 223 → 195 ms  | +23% (+5 to +33): 249 → 193 ms        | +31% (+2 to +41): 316 → 219 ms         |

#### The first minute, plain `node dist`

| Row                          | After the spawn | Requests answered | Time answering, the waking request included | p50 of the later requests | p99                    | Modules, area packages | Heap after `gc()` | RSS              |
| ---------------------------- | --------------- | ----------------- | ------------------------------------------- | ------------------------- | ---------------------- | ---------------------- | ----------------- | ---------------- |
| Leyyo, eager controllers     | 1 s             | 6                 | 456 ms (406–835)                            | 2.65 ms (1.65–3.45)       | 6.40 ms (1.65–11.72)   | 1,921, 20              | 44.5 MB           | 180 MB (177–182) |
|                              | 10 s            | 96                | 678 ms (612–976)                            | 2.33 ms (1.45–2.52)       | 4.05 ms (3.39–6.41)    | 1,921, 20              | 45.1 MB           | 182 MB (180–184) |
|                              | 30 s            | 296               | 1,005 ms (980–1,371)                        | 1.93 ms (1.67–2.27)       | 3.74 ms (3.26–4.95)    | 1,921, 20              | 45.5 MB           | 197 MB (183–200) |
|                              | 60 s            | 596               | 1,658 ms (1,495–2,024)                      | 2.03 ms (1.80–2.12)       | 4.50 ms (3.49–5.06)    | 1,921, 20              | 45.9 MB           | 214 MB (202–218) |
| Leyyo, `@Lazy()` controllers | 1 s             | 9                 | 252 ms (231–262)                            | 3.56 ms (1.16–4.22)       | 50.12 ms (41.88–59.58) | 375, 3                 | 21.2 MB           | 114 MB (113–117) |
|                              | 10 s            | 99                | 450 ms (398–501)                            | 2.23 ms (1.11–2.81)       | 9.52 ms (8.58–11.09)   | 375, 3                 | 21.6 MB           | 116 MB (76–117)  |
|                              | 30 s            | 299               | 925 ms (792–935)                            | 2.17 ms (1.67–2.33)       | 5.48 ms (4.91–7.30)    | 375, 3                 | 22.0 MB           | 123 MB (104–126) |
|                              | 60 s            | 599               | 1,401 ms (1,234–1,474)                      | 1.90 ms (1.43–2.10)       | 4.52 ms (3.96–5.04)    | 375, 3                 | 22.4 MB           | 140 MB (122–144) |
| Leyyo, units (`lazyEntry`)   | 1 s             | 9                 | 262 ms (246–316)                            | 3.71 ms (1.59–4.33)       | 49.57 ms (46.26–63.64) | 392, 3                 | 21.8 MB           | 114 MB (112–116) |
|                              | 10 s            | 99                | 539 ms (338–561)                            | 2.67 ms (0.92–3.47)       | 6.95 ms (5.93–8.70)    | 392, 3                 | 22.2 MB           | 120 MB (118–123) |
|                              | 30 s            | 299               | 1,041 ms (531–1,136)                        | 2.54 ms (0.84–3.11)       | 4.67 ms (2.14–5.54)    | 392, 3                 | 22.6 MB           | 124 MB (124–126) |
|                              | 60 s            | 599               | 1,629 ms (809–1,883)                        | 2.31 ms (0.78–2.85)       | 4.26 ms (3.94–5.48)    | 392, 3                 | 23.0 MB           | 140 MB (98–141)  |
| NestJS, eager modules        | 1 s             | 1                 | 953 ms (521–1,001)                          | 2.26 ms (1.53–3.00)       | 2.79 ms (2.00–3.59)    | 2,579, 20              | 47.0 MB           | 183 MB (178–186) |
|                              | 10 s            | 91                | 1,051 ms (624–1,115)                        | 1.11 ms (0.74–1.76)       | 3.31 ms (2.03–5.78)    | 2,579, 20              | 47.5 MB           | 184 MB (180–187) |
|                              | 30 s            | 291               | 1,268 ms (925–1,405)                        | 1.24 ms (0.79–1.39)       | 3.40 ms (2.79–4.20)    | 2,579, 20              | 47.6 MB           | 186 MB (181–188) |
|                              | 60 s            | 591               | 1,632 ms (1,422–1,963)                      | 1.38 ms (0.97–1.63)       | 3.73 ms (2.72–3.90)    | 2,579, 20              | 47.9 MB           | 199 MB (195–200) |
| NestJS, `LazyModuleLoader`   | 1 s             | 8                 | 297 ms (268–318)                            | 2.24 ms (0.96–2.90)       | 48.20 ms (28.97–52.36) | 1,094, 3               | 23.6 MB           | 123 MB (122–125) |
|                              | 10 s            | 98                | 456 ms (345–512)                            | 1.75 ms (0.71–2.04)       | 6.59 ms (4.17–14.34)   | 1,094, 3               | 23.9 MB           | 125 MB (123–127) |
|                              | 30 s            | 298               | 799 ms (626–880)                            | 1.72 ms (0.77–1.90)       | 3.91 ms (3.34–11.24)   | 1,094, 3               | 24.1 MB           | 133 MB (100–134) |
|                              | 60 s            | 598               | 1,195 ms (1,075–1,396)                      | 1.42 ms (0.98–1.88)       | 3.75 ms (3.53–4.65)    | 1,094, 3               | 24.4 MB           | 144 MB (112–145) |

#### The first minute, bundled, one file

| Row                          | After the spawn | Requests answered | Time answering, the waking request included | p50 of the later requests | p99                   | Modules, area packages | Heap after `gc()` | RSS              |
| ---------------------------- | --------------- | ----------------- | ------------------------------------------- | ------------------------- | --------------------- | ---------------------- | ----------------- | ---------------- |
| Leyyo, eager controllers     | 1 s             | 8                 | 287 ms (283–298)                            | 2.12 ms (1.11–3.71)       | 6.80 ms (2.52–10.05)  | –                      | 31.4 MB           | 184 MB (183–187) |
|                              | 10 s            | 98                | 483 ms (362–539)                            | 2.04 ms (0.80–2.87)       | 4.57 ms (2.74–5.66)   | –                      | 31.9 MB           | 186 MB (186–189) |
|                              | 30 s            | 298               | 860 ms (642–991)                            | 1.73 ms (0.83–2.68)       | 4.18 ms (3.86–4.65)   | –                      | 32.3 MB           | 193 MB (126–196) |
|                              | 60 s            | 598               | 1,514 ms (998–1,637)                        | 2.00 ms (0.86–2.43)       | 4.23 ms (3.94–5.07)   | –                      | 32.7 MB           | 207 MB (140–212) |
| Leyyo, `@Lazy()` controllers | 1 s             | 8                 | 234 ms (224–268)                            | 3.02 ms (1.16–5.37)       | 10.15 ms (7.29–22.48) | –                      | 19.8 MB           | 148 MB (145–149) |
|                              | 10 s            | 98                | 415 ms (363–522)                            | 2.11 ms (1.33–2.82)       | 5.81 ms (4.48–9.54)   | –                      | 20.4 MB           | 150 MB (148–153) |
|                              | 30 s            | 298               | 844 ms (677–1,019)                          | 1.80 ms (1.41–2.58)       | 4.70 ms (4.53–7.81)   | –                      | 20.8 MB           | 153 MB (150–155) |
|                              | 60 s            | 598               | 1,472 ms (1,157–1,557)                      | 1.84 ms (1.49–2.13)       | 4.23 ms (3.91–5.30)   | –                      | 21.2 MB           | 166 MB (162–172) |
| Leyyo, units (`lazyEntry`)   | 1 s             | 8                 | 252 ms (217–256)                            | 3.34 ms (1.29–4.59)       | 15.68 ms (6.63–19.16) | –                      | 20.0 MB           | 151 MB (148–152) |
|                              | 10 s            | 98                | 468 ms (351–497)                            | 1.98 ms (1.34–2.53)       | 7.35 ms (2.97–7.87)   | –                      | 20.5 MB           | 154 MB (150–156) |
|                              | 30 s            | 298               | 797 ms (631–988)                            | 1.92 ms (1.22–2.42)       | 5.14 ms (3.82–7.34)   | –                      | 21.0 MB           | 156 MB (151–159) |
|                              | 60 s            | 598               | 1,406 ms (1,186–1,582)                      | 1.77 ms (1.47–2.24)       | 4.75 ms (3.90–6.99)   | –                      | 21.4 MB           | 169 MB (166–172) |
| NestJS, eager modules        | 1 s             | 8                 | 306 ms (293–317)                            | 1.74 ms (1.33–2.82)       | 4.24 ms (2.10–5.61)   | –                      | 31.7 MB           | 176 MB (175–180) |
|                              | 10 s            | 98                | 442 ms (418–492)                            | 1.41 ms (1.20–2.02)       | 3.49 ms (2.96–4.29)   | –                      | 32.0 MB           | 177 MB (176–182) |
|                              | 30 s            | 298               | 767 ms (647–827)                            | 1.49 ms (0.98–1.68)       | 3.67 ms (2.93–4.05)   | –                      | 32.2 MB           | 179 MB (178–184) |
|                              | 60 s            | 598               | 1,210 ms (976–1,294)                        | 1.39 ms (0.93–1.58)       | 3.44 ms (2.97–4.30)   | –                      | 32.4 MB           | 189 MB (181–195) |
| NestJS, `LazyModuleLoader`   | 1 s             | 8                 | 227 ms (210–246)                            | 2.06 ms (0.99–3.92)       | 9.51 ms (4.45–16.03)  | –                      | 20.8 MB           | 146 MB (144–148) |
|                              | 10 s            | 98                | 369 ms (312–426)                            | 1.38 ms (1.06–2.09)       | 4.53 ms (2.48–5.81)   | –                      | 21.2 MB           | 149 MB (147–150) |
|                              | 30 s            | 298               | 751 ms (603–834)                            | 1.74 ms (1.20–1.95)       | 4.01 ms (3.47–4.80)   | –                      | 21.4 MB           | 155 MB (153–156) |
|                              | 60 s            | 598               | 1,160 ms (1,058–1,392)                      | 1.43 ms (1.17–1.86)       | 3.97 ms (3.42–4.31)   | –                      | 21.7 MB           | 169 MB (166–170) |

#### The first minute, like with like

| Build, measure (Leyyo / NestJS; ms, MB)         | Eager: Leyyo / NestJS                  | Lazy: `@Lazy()` / `LazyModuleLoader`   | Lazy: units / `LazyModuleLoader`       |
| ----------------------------------------------- | -------------------------------------- | -------------------------------------- | -------------------------------------- |
| plain `node dist`, the waking request (rentals) | equal (+55%, −62 to +61): 432 / 953    | +27% (+20 to +32): 170 / 234           | equal (+22%, −1 to +31): 184 / 234     |
| plain `node dist`, time answering at 1 s        | equal (+52%, −60 to +59): 456 / 953    | +15% (+2 to +27): 252 / 297            | equal (+12%, −18 to +23): 262 / 297    |
| plain `node dist`, time answering at 10 s       | equal (+36%, −56 to +45): 678 / 1051   | equal (+2%, −45 to +22): 450 / 456     | equal (−18%, −63 to +34): 539 / 456    |
| plain `node dist`, time answering at 30 s       | equal (+21%, −48 to +30): 1005 / 1268  | equal (−16%, −49 to +10): 925 / 799    | equal (−30%, −81 to +40): 1041 / 799   |
| plain `node dist`, time answering at 60 s       | equal (−2%, −42 to +24): 1658 / 1632   | equal (−17%, −37 to +12): 1401 / 1195  | equal (−36%, −75 to +42): 1629 / 1195  |
| plain `node dist`, p50 at 60 s                  | −47% (−118 to −11): 2.03 / 1.38        | equal (−34%, −115 to +24): 1.90 / 1.42 | equal (−63%, −192 to +58): 2.31 / 1.42 |
| plain `node dist`, p99 at 60 s                  | equal (−21%, −86 to +10): 4.50 / 3.73  | equal (−20%, −43 to +15): 4.52 / 3.75  | equal (−14%, −56 to +15): 4.26 / 3.75  |
| plain `node dist`, heap at 60 s                 | +4%: 45.9 / 47.9                       | +8%: 22.4 / 24.4                       | +6%: 23.0 / 24.4                       |
| plain `node dist`, RSS at 1 s                   | equal (+2%, −2 to +4): 180 / 183       | +7% (+4 to +10): 114 / 123             | +7% (+5 to +10): 114 / 123             |
| plain `node dist`, RSS at 60 s                  | −8% (−12 to −1): 214 / 199             | equal (+2%, −29 to +16): 140 / 144     | equal (+2%, −26 to +32): 140 / 144     |
| bundled, one file, the waking request (rentals) | +5% (+2 to +13): 270 / 284             | equal (−2%, −9 to +6): 208 / 204       | equal (−3%, −8 to +6): 209 / 204       |
| bundled, one file, time answering at 1 s        | equal (+6%, −2 to +11): 287 / 306      | equal (−3%, −28 to +9): 234 / 227      | equal (−11%, −22 to +12): 252 / 227    |
| bundled, one file, time answering at 10 s       | equal (−9%, −29 to +26): 483 / 442     | equal (−12%, −67 to +15): 415 / 369    | equal (−27%, −59 to +18): 468 / 369    |
| bundled, one file, time answering at 30 s       | equal (−12%, −53 to +22): 860 / 767    | equal (−12%, −69 to +19): 844 / 751    | equal (−6%, −64 to +24): 797 / 751     |
| bundled, one file, time answering at 60 s       | equal (−25%, −68 to +23): 1514 / 1210  | equal (−27%, −47 to +17): 1472 / 1160  | equal (−21%, −50 to +15): 1406 / 1160  |
| bundled, one file, p50 at 60 s                  | equal (−44%, −163 to +45): 2.00 / 1.39 | equal (−29%, −82 to +20): 1.84 / 1.43  | equal (−24%, −91 to +21): 1.77 / 1.43  |
| bundled, one file, p99 at 60 s                  | equal (−23%, −71 to +8): 4.23 / 3.44   | equal (−7%, −55 to +9): 4.23 / 3.97    | equal (−20%, −104 to +9): 4.75 / 3.97  |
| bundled, one file, heap at 60 s                 | −1%: 32.7 / 32.4                       | +2%: 21.2 / 21.7                       | +1%: 21.4 / 21.7                       |
| bundled, one file, RSS at 1 s                   | −4% (−7 to −2): 184 / 176              | equal (−1%, −3 to +2): 148 / 146       | equal (−4%, −5 to +0): 151 / 146       |
| bundled, one file, RSS at 60 s                  | equal (−9%, −17 to +28): 207 / 189     | equal (+2%, −3 to +4): 166 / 169       | equal (+0%, −3 to +2): 169 / 169       |

Every run and every request: `results/first-minute-2026-12-10.json`.

### One vCPU, 512 MB and 1024 MB

Not run. The command of "On a function-shaped machine" was written and read, not executed (no
container was started in this work). There is no number for a limited machine on this page, and
the tables above say nothing about one vCPU: there the measuring command shares the processor with
the application, and 512 MB is a real limit where the developer machine had none.

### What the numbers say

Each sentence is a row of the tables above. "Lower by" is in the unit of the table; the percentages
are the tables' own, (Nest − Leyyo) / Nest of the medians. "Equal" is the rule of "Method": the
ranges of the two rows overlap; where the medians still differ, the sentence says by how much and on
which side, and where one run makes the overlap, it says that too.

- **The waking request, plain `node dist`: Leyyo's medians are lower in all twelve comparisons, and
  it is ahead by the rule in six.** Eager against eager: 420 to 429 ms against 488 to 516 ms, 67 to
  87 ms (14 to 17%) less; ahead on billing (420 against 500 ms, 396–449 against 468–814), equal on
  `/ping`, rentals and admin, where Leyyo's slowest runs (453 to 479 ms) reach 2 to 14 ms past
  NestJS's fastest (450 to 465 ms). `@Lazy()` against `LazyModuleLoader`: ahead on all four, `/ping`
  (143 against 219 ms; 76 ms, 35%), rentals (150 against 223 ms; 73 ms, 33%), billing (178 against
  249 ms; 71 ms, 29%) and admin (249 against 316 ms; 67 ms, 21%). Units against `LazyModuleLoader`:
  ahead on `/ping` (153 against 219 ms; 66 ms, 30%); equal on rentals, billing and admin, where the
  medians are 64, 64 and 53 ms lower (29%, 26%, 17%) and one of the 20 units runs in each cell took
  322, 444 and 640 ms (the next slowest: 173, 224 and 319 ms; NestJS's fastest: 209, 228 and 290 ms,
  so on admin the run of 319 ms reaches past it too).
- **The waking request, bundled: equal in all twelve comparisons.** Eager: Leyyo's medians are 12 to
  20 ms lower (253 to 265 ms against 269 to 285 ms). Lazy: the medians are within 3 ms of each other
  in all eight comparisons (189 to 221 ms for `@Lazy()`, 190 to 219 ms for units, 192 to 219 ms for
  NestJS). The ranges overlap in every cell, so neither is ahead.
- **What bundling does to a row.** Leyyo's eager row gains 163 to 169 ms (38 to 40%) and NestJS's
  eager row 218 to 231 ms (45 to 46%), the ranges apart on all four first requests on both sides (in
  the run before, single bundled runs of 483 to 660 ms made NestJS's four cells "equal"). NestJS's
  lazy row gains 56 ms on billing and 97 ms on admin (23% and 31%, the ranges apart) and is equal on
  `/ping` and rentals, with medians 27 and 28 ms lower from the bundle. Leyyo's `@Lazy()` row gets
  slower on a light first request: 143 → 189 ms on `/ping` and 150 → 193 ms on rentals, the ranges
  apart; it is equal on billing (178 → 194 ms) and on admin (249 → 221 ms). Units: 153 → 190 ms on
  `/ping` and 159 → 194 ms on rentals, equal by one plain run each (193 and 322 ms; the next slowest
  took 178 and 173 ms, the fastest bundled ones 180 and 185 ms); equal on billing (185 → 193 ms) and
  on admin (263 → 219 ms). A bundle is read whole at the start, whatever the first request needs
  ("What each side writes"). So the fastest waking request of the run is Leyyo's `@Lazy()` row as
  plain files (143 ms on `/ping`), and bundling removes Leyyo's lead over NestJS on the lazy rows:
  21 to 35% plain for `@Lazy()`, the medians within 3 ms of each other when bundled.
- **Memory after the waking request** (medians; the command prints no range here). Plain: Leyyo's
  heap is 1.6 to 3.0 MB lower in every cell and it has loaded fewer modules (147 against 866 on
  `/ping` lazy, 1,921 against 2,579 eager); the RSS of the eager rows is 4 to 5 MB lower on Leyyo
  (179 to 184 MB against 183 to 189 MB); the RSS of the lazy rows is within 2 MB of each other on
  `/ping`, rentals and billing, and 9 to 10 MB lower on Leyyo on admin (130 and 131 MB against 140
  MB). Bundled: Leyyo's heap is 0.3 to 1.6 MB lower; the RSS of the eager rows is 6 to 9 MB lower on
  NestJS (174 to 181 MB against 183 to 187 MB); `@Lazy()` is within 2 MB of NestJS's lazy row (144
  to 152 MB against 144 to 154 MB) and units 3 to 6 MB above it (149 to 157 MB). On both sides a
  lazy row has a higher RSS bundled than plain (`/ping`: Leyyo 108 → 144 MB, NestJS 109 → 145 MB).
- **The first minute, plain: the time answering is equal in eleven of twelve comparisons; `@Lazy()`
  is ahead at 1 s, and NestJS's lazy median is lower from 30 s on.** Lazy: `@Lazy()` is ahead at 1 s
  (252 against 297 ms; 231–262 against 268–318) and units equal there (262 ms). At 10 s: 450 and 539
  against 456 ms; at 30 s: 925 and 1,041 against 799 ms; at 60 s: 1,401 and 1,629 against 1,195 ms,
  NestJS's median 206 and 434 ms lower (17% and 36%), equal by the rule. The units row is equal at
  60 s by one minute: one of its five took 809 ms at 60 s, the other four 1,517 to 1,883 ms, above
  NestJS's 1,075 to 1,396 ms. Eager: 456 against 953 ms at 1 s, 678 against 1,051 ms at 10 s, 1,005
  against 1,268 ms at 30 s and 1,658 against 1,632 ms at 60 s, equal at every point. The first three
  carry the waking request of these minutes, which NestJS's eager row answered in 515, 650, 953, 957
  and 1,001 ms (488 ms in the waking part; see below), so no verdict is drawn from them. The waking
  request of the lazy rows in these minutes: `@Lazy()` ahead (170 against 234 ms; 64 ms, 27%), units
  equal (184 against 234 ms; one of its five took 232 ms, NestJS's fastest 230 ms). Summed from the
  results file (median of the five runs), the about 595 requests after the waking one took 1,193 ms
  (eager), 1,228 ms (`@Lazy()`) and 1,397 ms (units) on Leyyo against 854 ms (eager) and 963 ms
  (lazy) on NestJS, 339, 265 and 434 ms more; single minutes took 630 ms (one of units) and 1,049 to
  1,699 ms (the other fourteen) on Leyyo and 679 to 1,162 ms on NestJS, so these ranges overlap too.
- **The first minute, bundled: equal at every point, NestJS's medians lower from 10 s on.** Time
  answering at 1 s: 287 against 306 ms eager (Leyyo's median 19 ms lower), 234 and 252 against 227
  ms lazy (NestJS's 7 and 25 ms lower). NestJS's medians are lower by 41, 46 and 99 ms at 10 s (442
  against 483 ms eager, 369 against 415 and 468 ms lazy), by 93, 93 and 46 ms at 30 s and by 304,
  312 and 246 ms at 60 s (25%, 27%, 21%): 1,210 against 1,514 ms eager, 1,160 against 1,472 and
  1,406 ms lazy. The ranges at 60 s: 998–1,637, 1,157–1,557 and 1,186–1,582 ms on Leyyo, 976–1,294
  and 1,058–1,392 ms on NestJS. The eager comparison is equal by one minute (998 ms; Leyyo's other
  four took 1,503 to 1,637 ms); the lazy ones overlap in two minutes each. The waking request of
  these runs: Leyyo ahead eager by 14 ms (270 against 284 ms, range +2 to +13), equal lazy (208 and
  209 against 204 ms). The later requests, summed as above: 1,247, 1,256 and 1,196 ms on Leyyo
  against 907 and 947 ms on NestJS, 340, 309 and 249 ms more; single minutes 725 to 1,374 ms against
  693 to 1,190 ms.
- **A request after the first: NestJS's median is lower in all six comparisons, by 0.34 to 0.89 ms,
  and it is ahead by the rule in one.** p50 of the later requests over the minute: 2.03, 1.90 and
  2.31 ms against 1.38 ms (eager) and 1.42 ms (lazy) plain; 2.00, 1.84 and 1.77 ms against 1.39 ms
  and 1.43 ms bundled. NestJS is ahead against the plain eager row (0.97–1.63 against 1.80–2.12 ms).
  Two comparisons are equal by one Leyyo minute: units plain (one minute of 0.78 ms, the other four
  2.21 to 2.85 ms, against 0.98–1.88 ms) and eager bundled (one of 0.86 ms, the other four 1.94 to
  2.43 ms, against 0.93–1.58 ms). The other three overlap in several minutes (`@Lazy()` plain
  1.43–2.10 against 0.98–1.88 ms; bundled 1.49–2.13 and 1.47–2.24 against 1.17–1.86 ms). It is a
  route that answers in one to two milliseconds, timed by a client on the same machine, and the
  medians of both sides are higher than in the run before, which ran on a busier machine: NestJS, on
  the same packages, 0.71 to 1.12 ms then and 1.38 to 1.43 ms now; Leyyo 0.80 to 1.51 ms then and
  1.77 to 2.31 ms now. So the level depends on something this command does not control, and the size
  of the difference is not settled by this run; its direction is the same in all six comparisons.
  p99 at 60 s: equal in all six, NestJS's median 0.26 to 0.79 ms lower in all six (3.44 to 3.97 ms
  against 4.23 to 4.75 ms).
- **The first call of an area.** On the lazy rows it is the p99 at 1 s, and equal: plain 50.1 ms
  (`@Lazy()`) and 49.6 ms (units) against 48.2 ms, the ranges 41.9–63.6 and 29.0–52.4 ms; the first
  call of billing, which loads stripe, took 44 to 68 ms in the ten Leyyo minutes and 31 to 55 ms in
  the five of NestJS (the results file). Bundled: 10.2 and 15.7 ms against 9.5 ms, the ranges
  6.6–22.5 and 4.5–16.0 ms. On the eager rows nothing is left to load; there the first call of
  billing took 3.4 to 12.0 ms on Leyyo (median 6.5 ms) against 0.8 to 3.0 ms on NestJS (median 1.2
  ms) plain, the ranges apart, and 2.6 to 10.3 ms (7.1 ms) against 1.1 to 4.7 ms (2.4 ms) bundled,
  the ranges overlapping (the results file; in the table it is the p99 at 1 s of the bundled rows,
  6.80 against 4.24 ms). Leyyo's ten eager minutes fall in two groups here: 2.6 to 3.7 ms in four
  and 6.5 to 12.0 ms in six.
- **Memory over the minute.** Heap at 60 s (two runs): plain 1.4 to 2.0 MB lower on Leyyo (45.9
  against 47.9 MB eager, 22.4 and 23.0 against 24.4 MB lazy); bundled 0.3 MB lower on NestJS eager
  (32.4 against 32.7 MB) and 0.3 to 0.5 MB lower on Leyyo lazy. RSS, plain: at 1 s equal eager (180
  against 183 MB) and 9 MB lower on Leyyo on both lazy rows (114 against 123 MB); at 60 s 15 MB
  lower on NestJS eager (199 against 214 MB; 195–200 against 202–218, apart by 2 MB) and equal lazy
  (140 against 144 MB on both). RSS, bundled: at 1 s 8 MB lower on NestJS eager (176 against 184 MB)
  and equal lazy (146 against 148 and 151 MB, the units range ending at +0); at 60 s equal in all
  three (189 against 207 MB eager; 169 against 166 and 169 MB lazy). By the medians the RSS grows
  over the minute on every row, by 18 to 34 MB on Leyyo and by 13 to 23 MB on NestJS; the largest
  value in the tables is 218 MB. In four single minutes the RSS fell during the minute, on both
  sides (Leyyo `@Lazy()`, plain: 117 MB at 1 s and 76 MB at 10 s; Leyyo eager, bundled: 187 MB at 10
  s and 126 MB at 30 s; Leyyo units, plain: 124 MB at 30 s and 98 MB at 60 s; NestJS lazy, plain:
  125 MB at 10 s and 100 MB at 30 s); these are the low ends of the ranges. Each of the four is also
  its row's fastest minute by the p50, and two of them are the minutes of 0.78 and 0.86 ms named
  above. The cause was not looked into.
- **The plain waking request of NestJS's eager row is slower in the minute part than in the waking
  part.** Rentals as the first request, waking part → minute part (medians): NestJS eager 488 → 953
  ms, in two groups (515 and 650 ms; 953, 957 and 1,001 ms). Leyyo eager 421 → 432 ms, four minutes
  of 390 to 454 ms and one of 833 ms. The lazy rows are 11 to 25 ms slower there (`@Lazy()` 150 →
  170 ms, units 159 → 184 ms, `LazyModuleLoader` 223 → 234 ms), and bundled the two parts agree
  within 15 ms on every row (257 → 270, 193 → 208, 194 → 209, 270 → 284, 195 → 204 ms). In the
  waking part the same build starts again within seconds; in the minute part about every ten
  minutes. In the run before both eager rows did it (Leyyo 431 → 769 ms, NestJS 505 → 1,059 ms). The
  cause was not looked into, so the eager row of "the waking request (rentals)" and of the time
  answering up to 30 s in the plain half of the last table (`+55%`, `+52%`, `+36%`, `+21%`, all
  "equal") is not a reading of the two frameworks.
- **Requests answered**: 591 to 599 of the 600 a minute could hold; the difference between the rows
  is the length of the waking request, after which the traffic starts.
- **Against the run before** (`@leyyo/core` 2.0.170, `@leyyo/server` 2.0.82, a load average of 12 to
  6; the NestJS rows ran on the same packages both times, so what they moved by is what a second run
  moves by on this machine). No time of any row, on either side, moved outside the overlap of its
  two ranges: not the waking request, not the time answering, the p50 or the p99 at any point, not
  the first calls. By the medians the waking request is 2 to 18 ms lower on NestJS and 4 to 24 ms
  lower on Leyyo, and the time of a request after the first is higher on both (above). The verdicts
  that changed follow single runs, among them NestJS's gain from bundling its eager row (equal then,
  ahead now), which waking cell of the eager rows and of units is "ahead", the p50 against the plain
  eager row (equal then, NestJS ahead now) and the p99 against it (NestJS ahead then, equal now).
  What moved outside its range is memory, by little: the heap of the Leyyo rows up to 0.2 MB higher
  (two runs each), and the RSS of the plain units row over the minute, 9 to 10 MB lower at 30 s and
  60 s.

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
  medians 12 to 20 ms lower; lazy: the medians within 3 ms of each other); the plain waking request
  of the eager rows on `/ping`, rentals and admin (Leyyo's medians 67 to 87 ms lower, the ranges
  overlapping by 2 to 14 ms) and of units on rentals, billing and admin (Leyyo's 53 to 64 ms lower;
  one slow run of 20 in each cell); the time answering at 1, 10, 30 and 60 s, plain and bundled, in
  23 of 24 comparisons; the p50 of a request after the first in five of six and the p99 at 60 s in
  all six; the first call of an area on the lazy rows and on the bundled eager row; the RSS at 60 s
  in five of six, and at 1 s on the plain eager rows and the bundled lazy rows.
- **NestJS ahead: a request after the first, against the plain eager row** (p50 1.38 against 2.03
  ms; 0.97–1.63 against 1.80–2.12). Its median is lower in all six comparisons, by 0.34 to 0.89 ms,
  and two of the five that are equal are so by one Leyyo minute each.
- **NestJS ahead: the first call of an area on the plain eager row**: the first call of billing took
  0.8 to 3.0 ms (median 1.2 ms) against 3.4 to 12.0 ms (median 6.5 ms).
- **NestJS ahead: the RSS of the eager row.** From a bundle 8 MB at 1 s (176 against 184 MB, ranges
  apart) and 6 to 9 MB after the waking request (medians); as plain files 15 MB at 60 s (199 against
  214 MB, ranges apart by 2 MB), where Leyyo's is 4 to 5 MB lower after the waking request.
- **NestJS ahead: what bundling does to a lazy row.** Leyyo's `@Lazy()` row wakes 46 and 43 ms later
  from a bundle on `/ping` and rentals (ranges apart) and units 37 and 35 ms later by the medians
  (equal by one run each); NestJS's lazy row gets slower in none, and gains 56 and 97 ms on billing
  and admin (ranges apart).
- **NestJS's medians lower, inside overlapping ranges:** the time answering from a bundle from 10 s
  on (41 to 99 ms at 10 s; 246 to 312 ms, 21 to 27%, at 60 s) and of the plain lazy rows at 30 s and
  60 s (206 and 434 ms at 60 s); the p99 at 60 s in all six comparisons (0.26 to 0.79 ms); the first
  call of billing on the bundled eager row (2.4 against 7.1 ms).
- **Leyyo ahead, timed:** the waking request as plain `node dist` in six of twelve comparisons (80
  ms eager on billing; 67 to 76 ms `@Lazy()` on all four first requests; 66 ms units on `/ping`),
  with its medians lower in the other six; the waking request of the minute part on the plain
  `@Lazy()` row (170 against 234 ms) and on the bundled eager row (270 against 284 ms); the time
  answering at 1 s on the plain `@Lazy()` row (252 against 297 ms); the heap as plain files (1.4 to
  3.0 MB); the RSS of the plain lazy rows at 1 s (9 MB).

## Findings against Leyyo

From the run of 2026-12-10 on `@leyyo/core` 2.0.175 and `@leyyo/server` 2.0.86 (one run, a load
average of 6 to 4.5; "What the numbers say" has the rows). The two earlier runs of that day, on
`@leyyo/server` 2.0.78 and 2.0.82, are named where they read differently. None of the findings was
looked into: the command measures from outside and does not say where the time or the memory goes.

1. **A request after the first takes longer than on NestJS by the medians, in all six comparisons.**
   p50 1.77 to 2.31 ms against 1.38 to 1.43 ms, 0.34 to 0.89 ms more: the ranges apart against the
   plain eager row, equal by one Leyyo minute in two comparisons, overlapping in three. The about
   595 later requests of a minute take, by the medians, 265 to 434 ms more plain and 249 to 340 ms
   more bundled, with ranges that overlap. The first run of the day had the ranges apart in all six
   comparisons (1.47 to 1.52 ms against 0.99 to 1.19 ms), the second was equal in all six with
   Leyyo's median higher in four (by 0.07 to 0.39 ms). The direction is the same in the three runs;
   the size is not, and the level of both sides moves from run to run by as much as the difference.
2. **From a bundle, Leyyo's median is behind in time answering from 10 s on**: by 41 to 99 ms at 10
   s and by 246 to 312 ms (21 to 27%) at 60 s, equal by the rule at every point (the eager row by
   one minute). It follows finding 1; in the first run NestJS was ahead by the rule (313 to 321 ms
   at 60 s).
3. **As plain files, the lead of the waking request does not outlast the minute.** `@Lazy()` is
   ahead at 1 s (252 against 297 ms) and its median is 206 ms behind at 60 s; the median of units is
   434 ms behind at 60 s and that of the eager row 26 ms; all three are equal by the rule at 60 s.
4. **Bundling makes Leyyo's lazy rows wake later on a light first request**, in all three runs:
   `@Lazy()` 143 → 189 ms on `/ping` and 150 → 193 ms on rentals, the ranges apart; units 153 → 190
   ms and 159 → 194 ms, equal by one run each. NestJS's lazy row does not get slower, and from a
   bundle the lazy medians of the two sides are within 3 ms of each other.
5. **RSS.** After the waking request from a bundle NestJS's eager row is 6 to 9 MB lower and its
   lazy row 3 to 6 MB lower than units; `@Lazy()` is within 2 MB of it. As plain files Leyyo's eager
   row is 4 to 5 MB lower than NestJS's after the waking request and 15 MB higher at 60 s (214
   against 199 MB, the ranges apart by 2 MB). At 1 s of the minute NestJS's bundled eager row is 8
   MB lower; the other five comparisons at 60 s are equal. Over the minute Leyyo's RSS grows by 18
   to 34 MB, NestJS's by 13 to 23 MB (medians); the heap after a collection grows by 1.2 to 1.4 MB
   on Leyyo and by 0.7 to 0.9 MB on NestJS, so most of that growth is outside the collected heap.
6. **The first call of an area on the eager row**: 3.4 to 12.0 ms (median 6.5 ms) for the first call
   of billing as plain files against 0.8 to 3.0 ms (median 1.2 ms) on NestJS's eager row, the ranges
   apart, and 2.6 to 10.3 ms (7.1 ms) against 1.1 to 4.7 ms (2.4 ms) from a bundle, the ranges
   overlapping, with every module loaded at the start. Leyyo's ten minutes fall in two groups, 2.6
   to 3.7 ms in four and 6.5 to 12.0 ms in six.
7. **A bundle without `keepNames`** answers every area of the lazy rows with 500 and a message that
   does not name the cause (nvl-t865, "What the suite asserts"); not timed, listed here so the list
   is whole.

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
