# The first minute, as a serverless function lives it

A process on a function platform is started by a request, answers for a while and is thrown
away; what counts is its first minute, not its week. This topic takes the twenty-area application
of `workspaces/lazy-curve` (nvl-68) and measures that minute: the request that wakes the process,
then the first 60 seconds of the traffic to the areas that are called every minute. Each row runs
as plain `node dist` and bundled into one file with esbuild. It was measured on the developer
machine (2026-12-11, 16 CPUs) and on a function-shaped machine (a Linux container of one vCPU, once
with 512 MB and once with 1024 MB; 2026-12-11, on newer Leyyo packages). Todo nvl-75 of leyyo/common-mono; it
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
NVL_FIRST_MINUTE_FULL=1 npm test -w @leyyo/nest-vs-leyyo-first-minute   # and nvl-t869, about 2
minutes
node workspaces/first-minute/commands/measure.cjs                # the real run: builds, then measures
node workspaces/first-minute/commands/measure.cjs --quick        # about 2 minutes, proves the command; its numbers mean nothing
node workspaces/first-minute/commands/measure.cjs --no-build --only wake --rows leyyo-lazy,nest-lazy --builds bundled
```

The real run starts about 1,000 processes for the waking request (40 cells, 20 runs for the time
and 5 for the memory) and lives 70 real minutes (10 cells, 5 for the times and 2 for the memory):
the four runs of 2026-12-10 and 2026-12-11 took 4,485 to 4,559 s, 75 to 76 minutes each, after
the build; the two runs in the container of one vCPU took 4,782 and 4,715 s. `--minute-runs 3 --minute-memory-runs 1` should bring it to about 45 (not run that way). Nothing else should run on the machine beside it:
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
  -w /repo node:24.22.1 node workspaces/first-minute/commands/measure.cjs --no-build --suffix linux-1cpu-512m
# and once more with --memory=1024m --suffix linux-1cpu-1024m
```

The image names the patch version, the Node.js of the developer machine's tables: on the day of the
runs (2026-12-11) `node:24` was Node.js 24.24.0, and a container on it would have been compared
with a host on 24.22.1.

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

Measured in the night of 2026-12-10 to 2026-12-11 with `node
workspaces/first-minute/commands/measure.cjs`, the whole command in one run of 4,559 s (76 minutes),
from 00:16 to 01:32 local time on 2026-12-11. The command names its results file by the UTC date, so
the file is `results/first-minute-2026-12-10.json`. The versions are in the first line below and in
the results file (`@leyyo/core` 2.0.180, `@leyyo/server` 2.0.87, `@leyyo/server-node` 2.0.25; the
suite was last run with the versions at the head of this page). It is the fourth run under that file
name, each on newer Leyyo packages and the same NestJS packages; the file was written over each
time, and the tables and the results file of the run before this one (`@leyyo/core` 2.0.175,
`@leyyo/server` 2.0.86) are in the history of this repository. The numbers below are this run's; the
run before is named once, in the last point of "What the numbers say".

The conditions, as they were: the machine was not idle. Its load average was about 6.5 when the
command started and about 5.2 when it ended, on 16 CPUs, from other programs running beside it. It
is one run on one machine: 20 processes per cell for the waking request, 5 minutes per row for the
times of the first minute and 2 for its modules and heap. How even it is, read from the single runs
in the results file:

- **The waking request.** The cells are tight: the 20 runs of a cell lie within about 10 to 38 ms of
  each other in 39 of the 40 cells. Three single runs stand out: 165 ms on Leyyo's plain `@Lazy()`
  row (`/ping`; the next slowest run took 143 ms), 254 ms on NestJS's plain lazy row (`/ping`; 211
  ms) and 207 ms on Leyyo's bundled `@Lazy()` row (billing; 192 ms). None of them decides a
  comparison. What is decided by little: the bundled eager rows, whose ranges lie 1 to 5 ms apart on
  three first requests and overlap by 1 ms on the fourth, and the plain-against-bundled comparison
  of Leyyo's two lazy rows on admin, whose ranges overlap by 3 and 2 ms.
- **The first minute.** Five minutes per row are few, and they follow the round more than the row.
  The rows alternate from run to run, so the first minute of every row was measured in the same
  stretch of the run, and in all ten rows it is the slowest of the five: its requests after the
  first took 1,022 to 1,651 ms in sum where the other forty minutes took 528 to 1,388 ms, and its
  p50 is 1.71 to 2.78 ms where the others have 0.75 to 2.24 ms. So the upper end of every range of
  the later requests, on both sides, is that first round. Leyyo's 30 minutes have a p50 of 1.34 to
  2.78 ms in 28 and of 0.82 and 0.75 ms in the other two (eager plain, units bundled); NestJS's 20
  minutes lie between 0.75 and 2.31 ms. The plain waking request of both eager rows falls in two
  groups in these minutes: Leyyo's in 385 and 507 ms and in 784, 848 and 911 ms, NestJS's in 484 ms
  and in 999, 1,026, 1,037 and 1,045 ms. No verdict is drawn below from a row that rests on one of
  these.

So a comparison of this run is read by its ranges first, a difference of medians inside overlapping
ranges is said as that, and a comparison whose range ends at `+0`, `−0`, `+1` or `−1` is one run
away from the other reading.

Node.js 24.22.1, darwin arm64, Apple M3 Max, 16 CPUs; `@leyyo/core` 2.0.180, `@leyyo/server` 2.0.87; `@nestjs/core` 12.6.3 on Express; esbuild 0.28.2; 20 fresh processes per cell for the waking request and 5 more for the memory; 5 minutes per row for the times and 2 more for the memory, 10 requests a second; median (min–max), a single value when every run gave the same.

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

| Row                          | `/ping` (no area) | rentals (luxon)  | billing (stripe) | admin (exceljs)  |
| ---------------------------- | ----------------- | ---------------- | ---------------- | ---------------- |
| Leyyo, eager controllers     | 392 ms (379–408)  | 385 ms (372–402) | 387 ms (374–404) | 395 ms (383–419) |
| Leyyo, `@Lazy()` controllers | 134 ms (131–165)  | 143 ms (139–150) | 165 ms (161–179) | 233 ms (227–243) |
| Leyyo, units (`lazyEntry`)   | 145 ms (141–152)  | 152 ms (147–161) | 177 ms (170–186) | 244 ms (237–250) |
| NestJS, eager modules        | 453 ms (433–467)  | 454 ms (439–477) | 448 ms (435–469) | 463 ms (455–490) |
| NestJS, `LazyModuleLoader`   | 201 ms (194–254)  | 204 ms (197–223) | 225 ms (217–246) | 286 ms (277–297) |

#### After the waking request, plain `node dist`: memory

Modules loaded, area packages of the twenty, heap after a full collection, RSS from outside the
process (medians).

| Row                          | `/ping` (no area)          | rentals (luxon)            | billing (stripe)           | admin (exceljs)            |
| ---------------------------- | -------------------------- | -------------------------- | -------------------------- | -------------------------- |
| Leyyo, eager controllers     | 1,921, 20, 44.0 MB, 178 MB | 1,921, 20, 44.1 MB, 177 MB | 1,921, 20, 44.3 MB, 179 MB | 1,921, 20, 44.8 MB, 183 MB |
| Leyyo, `@Lazy()` controllers | 147, 0, 16.4 MB, 107 MB    | 150, 1, 17.4 MB, 109 MB    | 368, 1, 19.8 MB, 121 MB    | 820, 1, 25.5 MB, 130 MB    |
| Leyyo, units (`lazyEntry`)   | 167, 0, 17.3 MB, 109 MB    | 169, 1, 18.1 MB, 110 MB    | 387, 1, 20.5 MB, 121 MB    | 839, 1, 26.2 MB, 131 MB    |
| NestJS, eager modules        | 2,579, 20, 46.9 MB, 181 MB | 2,579, 20, 47.0 MB, 181 MB | 2,579, 20, 46.9 MB, 181 MB | 2,579, 20, 47.6 MB, 186 MB |
| NestJS, `LazyModuleLoader`   | 866, 0, 19.2 MB, 108 MB    | 869, 1, 20.0 MB, 109 MB    | 1,087, 1, 22.4 MB, 119 MB  | 1,497, 1, 27.7 MB, 138 MB  |

#### The waking request, bundled, one file: spawn to the answer

| Row                          | `/ping` (no area) | rentals (luxon)  | billing (stripe) | admin (exceljs)  |
| ---------------------------- | ----------------- | ---------------- | ---------------- | ---------------- |
| Leyyo, eager controllers     | 239 ms (234–246)  | 243 ms (235–250) | 241 ms (236–252) | 250 ms (245–261) |
| Leyyo, `@Lazy()` controllers | 181 ms (175–187)  | 186 ms (181–196) | 186 ms (182–207) | 212 ms (208–230) |
| Leyyo, units (`lazyEntry`)   | 185 ms (176–201)  | 191 ms (178–209) | 186 ms (181–206) | 215 ms (206–239) |
| NestJS, eager modules        | 258 ms (251–284)  | 260 ms (252–270) | 254 ms (251–273) | 270 ms (262–279) |
| NestJS, `LazyModuleLoader`   | 178 ms (174–187)  | 181 ms (176–188) | 183 ms (179–189) | 206 ms (201–218) |

#### After the waking request, bundled, one file: memory

Heap after a full collection, RSS from outside the process (medians); a bundle is one file, so its
module count says nothing.

| Row                          | `/ping` (no area) | rentals (luxon) | billing (stripe) | admin (exceljs) |
| ---------------------------- | ----------------- | --------------- | ---------------- | --------------- |
| Leyyo, eager controllers     | 30.8 MB, 183 MB   | 30.9 MB, 184 MB | 31.1 MB, 185 MB  | 31.5 MB, 186 MB |
| Leyyo, `@Lazy()` controllers | 18.0 MB, 143 MB   | 18.5 MB, 145 MB | 19.1 MB, 144 MB  | 22.6 MB, 151 MB |
| Leyyo, units (`lazyEntry`)   | 18.3 MB, 149 MB   | 18.7 MB, 150 MB | 19.3 MB, 149 MB  | 22.9 MB, 156 MB |
| NestJS, eager modules        | 31.4 MB, 174 MB   | 31.5 MB, 174 MB | 31.4 MB, 171 MB  | 32.2 MB, 180 MB |
| NestJS, `LazyModuleLoader`   | 19.5 MB, 142 MB   | 19.8 MB, 144 MB | 20.3 MB, 144 MB  | 23.1 MB, 152 MB |

#### The waking request, like with like

| Build, first request                 | Eager: Leyyo / NestJS                | Lazy: `@Lazy()` / `LazyModuleLoader` | Lazy: units / `LazyModuleLoader`     |
| ------------------------------------ | ------------------------------------ | ------------------------------------ | ------------------------------------ |
| plain `node dist`, `/ping` (no area) | +13% (+6 to +19): 392 / 453 ms       | +33% (+15 to +49): 134 / 201 ms      | +27% (+22 to +44): 145 / 201 ms      |
| plain `node dist`, rentals (luxon)   | +15% (+8 to +22): 385 / 454 ms       | +30% (+24 to +38): 143 / 204 ms      | +26% (+18 to +34): 152 / 204 ms      |
| plain `node dist`, billing (stripe)  | +14% (+7 to +20): 387 / 448 ms       | +27% (+18 to +35): 165 / 225 ms      | +21% (+14 to +31): 177 / 225 ms      |
| plain `node dist`, admin (exceljs)   | +15% (+8 to +22): 395 / 463 ms       | +19% (+12 to +24): 233 / 286 ms      | +15% (+10 to +20): 244 / 286 ms      |
| bundled, one file, `/ping` (no area) | +7% (+2 to +17): 239 / 258 ms        | equal (−2%, −7 to +6): 181 / 178 ms  | equal (−4%, −15 to +6): 185 / 178 ms |
| bundled, one file, rentals (luxon)   | +7% (+1 to +13): 243 / 260 ms        | equal (−3%, −11 to +3): 186 / 181 ms | equal (−6%, −19 to +5): 191 / 181 ms |
| bundled, one file, billing (stripe)  | equal (+5%, −0 to +14): 241 / 254 ms | equal (−2%, −16 to +4): 186 / 183 ms | equal (−2%, −15 to +4): 186 / 183 ms |
| bundled, one file, admin (exceljs)   | +7% (+1 to +12): 250 / 270 ms        | equal (−3%, −14 to +4): 212 / 206 ms | equal (−4%, −19 to +5): 215 / 206 ms |

#### Plain against bundled, each row against itself

(plain − bundled) / plain of the medians, positive when the bundle is faster.

| Row                          | `/ping` (no area)               | rentals (luxon)                 | billing (stripe)                     | admin (exceljs)                       |
| ---------------------------- | ------------------------------- | ------------------------------- | ------------------------------------ | ------------------------------------- |
| Leyyo, eager controllers     | +39% (+35 to +43): 392 → 239 ms | +37% (+33 to +42): 385 → 243 ms | +38% (+33 to +42): 387 → 241 ms      | +37% (+32 to +42): 395 → 250 ms       |
| Leyyo, `@Lazy()` controllers | −35% (−43 to −6): 134 → 181 ms  | −30% (−41 to −21): 143 → 186 ms | −13% (−29 to −2): 165 → 186 ms       | equal (+9%, −1 to +14): 233 → 212 ms  |
| Leyyo, units (`lazyEntry`)   | −28% (−42 to −16): 145 → 185 ms | −26% (−43 to −10): 152 → 191 ms | equal (−5%, −21 to +3): 177 → 186 ms | equal (+12%, −1 to +17): 244 → 215 ms |
| NestJS, eager modules        | +43% (+35 to +46): 453 → 258 ms | +43% (+38 to +47): 454 → 260 ms | +43% (+37 to +46): 448 → 254 ms      | +42% (+39 to +46): 463 → 270 ms       |
| NestJS, `LazyModuleLoader`   | +11% (+3 to +31): 201 → 178 ms  | +12% (+5 to +21): 204 → 181 ms  | +19% (+13 to +27): 225 → 183 ms      | +28% (+21 to +32): 286 → 206 ms       |

#### The first minute, plain `node dist`

| Row                          | After the spawn | Requests answered | Time answering, the waking request included | p50 of the later requests | p99                    | Modules, area packages | Heap after `gc()` | RSS              |
| ---------------------------- | --------------- | ----------------- | ------------------------------------------- | ------------------------- | ---------------------- | ---------------------- | ----------------- | ---------------- |
| Leyyo, eager controllers     | 1 s             | 3                 | 793 ms (418–911)                            | 4.09 ms (1.51–4.51)       | 8.56 ms (1.51–13.20)   | 1,921, 20              | 44.2 MB           | 179 MB (178–182) |
|                              | 10 s            | 93                | 945 ms (698–1,165)                          | 1.78 ms (0.96–3.20)       | 4.87 ms (2.05–6.24)    | 1,921, 20              | 45.1 MB           | 181 MB (180–184) |
|                              | 30 s            | 293               | 1,143 ms (1,014–1,657)                      | 1.69 ms (0.77–2.63)       | 4.30 ms (3.42–5.64)    | 1,921, 20              | 45.5 MB           | 196 MB (195–199) |
|                              | 60 s            | 593               | 1,756 ms (1,561–2,197)                      | 1.71 ms (0.82–2.51)       | 4.22 ms (3.71–4.91)    | 1,921, 20              | 45.8 MB           | 209 MB (204–215) |
| Leyyo, `@Lazy()` controllers | 1 s             | 9                 | 252 ms (222–265)                            | 3.03 ms (0.96–3.81)       | 50.29 ms (38.68–59.31) | 375, 3                 | 21.2 MB           | 114 MB (114–117) |
|                              | 10 s            | 99                | 464 ms (418–532)                            | 2.33 ms (2.11–3.09)       | 8.28 ms (6.24–9.00)    | 375, 3                 | 21.6 MB           | 116 MB (115–118) |
|                              | 30 s            | 299               | 928 ms (748–1,036)                          | 2.43 ms (1.43–2.68)       | 4.97 ms (4.35–6.69)    | 375, 3                 | 22.0 MB           | 124 MB (123–126) |
|                              | 60 s            | 599               | 1,440 ms (1,368–1,610)                      | 1.96 ms (1.88–2.36)       | 4.47 ms (4.03–6.28)    | 375, 3                 | 22.4 MB           | 141 MB (138–142) |
| Leyyo, units (`lazyEntry`)   | 1 s             | 9                 | 270 ms (254–331)                            | 3.39 ms (1.15–4.29)       | 53.26 ms (50.43–89.88) | 392, 3                 | 21.8 MB           | 114 MB (113–116) |
|                              | 10 s            | 99                | 452 ms (415–561)                            | 2.22 ms (1.34–3.24)       | 7.18 ms (6.95–10.21)   | 392, 3                 | 22.2 MB           | 120 MB (118–122) |
|                              | 30 s            | 299               | 856 ms (785–1,154)                          | 1.69 ms (1.67–3.06)       | 4.92 ms (4.11–5.64)    | 392, 3                 | 22.6 MB           | 124 MB (122–126) |
|                              | 60 s            | 599               | 1,424 ms (1,327–1,832)                      | 1.97 ms (1.55–2.78)       | 4.78 ms (3.64–5.17)    | 392, 3                 | 23.0 MB           | 138 MB (137–139) |
| NestJS, eager modules        | 1 s             | 1                 | 1,026 ms (493–1,045)                        | 1.97 ms                   | 2.55 ms                | 2,579, 20              | 47.0 MB           | 182 MB (181–184) |
|                              | 10 s            | 90                | 1,145 ms (652–1,186)                        | 1.61 ms (1.06–1.69)       | 3.03 ms (2.55–3.73)    | 2,579, 20              | 47.4 MB           | 184 MB (183–195) |
|                              | 30 s            | 290               | 1,388 ms (1,115–1,490)                      | 1.38 ms (1.01–2.19)       | 3.45 ms (2.67–3.85)    | 2,579, 20              | 47.6 MB           | 185 MB (185–196) |
|                              | 60 s            | 590               | 1,792 ms (1,691–2,024)                      | 1.27 ms (1.03–2.16)       | 3.31 ms (2.75–3.74)    | 2,579, 20              | 47.9 MB           | 198 MB (197–209) |
| NestJS, `LazyModuleLoader`   | 1 s             | 8                 | 319 ms (286–497)                            | 3.08 ms (1.26–3.81)       | 54.38 ms (39.02–75.40) | 1,094, 3               | 23.5 MB           | 125 MB (120–126) |
|                              | 10 s            | 98                | 522 ms (495–654)                            | 2.19 ms (1.54–2.45)       | 7.25 ms (6.92–11.83)   | 1,094, 3               | 23.9 MB           | 125 MB (122–128) |
|                              | 30 s            | 298               | 938 ms (757–1,027)                          | 1.74 ms (1.44–2.26)       | 3.88 ms (3.82–4.24)    | 1,094, 3               | 24.1 MB           | 134 MB (132–136) |
|                              | 60 s            | 598               | 1,456 ms (1,191–1,628)                      | 1.97 ms (1.36–2.31)       | 3.68 ms (3.47–3.89)    | 1,094, 3               | 24.5 MB           | 143 MB (137–146) |

#### The first minute, bundled, one file

| Row                          | After the spawn | Requests answered | Time answering, the waking request included | p50 of the later requests | p99                   | Modules, area packages | Heap after `gc()` | RSS              |
| ---------------------------- | --------------- | ----------------- | ------------------------------------------- | ------------------------- | --------------------- | ---------------------- | ----------------- | ---------------- |
| Leyyo, eager controllers     | 1 s             | 8                 | 295 ms (283–301)                            | 2.87 ms (1.23–4.14)       | 6.73 ms (5.04–10.81)  | –                      | 31.4 MB           | 185 MB (180–187) |
|                              | 10 s            | 98                | 439 ms (409–566)                            | 1.39 ms (1.19–3.11)       | 4.77 ms (3.38–6.71)   | –                      | 31.9 MB           | 187 MB (181–189) |
|                              | 30 s            | 298               | 783 ms (768–1,088)                          | 1.58 ms (1.39–2.91)       | 4.19 ms (3.73–4.77)   | –                      | 32.3 MB           | 194 MB (189–196) |
|                              | 60 s            | 598               | 1,411 ms (1,152–1,760)                      | 1.85 ms (1.35–2.64)       | 4.24 ms (3.91–4.40)   | –                      | 32.7 MB           | 207 MB (201–212) |
| Leyyo, `@Lazy()` controllers | 1 s             | 8                 | 250 ms (234–254)                            | 3.61 ms (2.29–3.67)       | 16.46 ms (6.63–22.05) | –                      | 19.9 MB           | 149 MB (146–151) |
|                              | 10 s            | 98                | 461 ms (367–525)                            | 2.43 ms (1.52–3.01)       | 5.93 ms (3.21–8.99)   | –                      | 20.4 MB           | 151 MB (148–155) |
|                              | 30 s            | 298               | 777 ms (726–1,090)                          | 1.78 ms (1.56–2.89)       | 4.77 ms (4.29–5.00)   | –                      | 20.8 MB           | 154 MB (150–158) |
|                              | 60 s            | 598               | 1,397 ms (1,094–1,662)                      | 1.88 ms (1.34–2.63)       | 4.39 ms (3.73–4.53)   | –                      | 21.2 MB           | 167 MB (161–172) |
| Leyyo, units (`lazyEntry`)   | 1 s             | 8                 | 246 ms (224–253)                            | 3.34 ms (1.15–3.71)       | 17.83 ms (6.73–18.71) | –                      | 20.0 MB           | 150 MB (150–152) |
|                              | 10 s            | 98                | 461 ms (302–495)                            | 2.31 ms (0.80–2.71)       | 5.29 ms (2.44–5.63)   | –                      | 20.5 MB           | 152 MB (151–155) |
|                              | 30 s            | 298               | 893 ms (508–997)                            | 2.16 ms (0.83–2.57)       | 4.26 ms (2.42–5.05)   | –                      | 20.9 MB           | 155 MB (154–156) |
|                              | 60 s            | 598               | 1,363 ms (742–1,710)                        | 1.86 ms (0.75–2.48)       | 3.90 ms (2.49–4.18)   | –                      | 21.3 MB           | 167 MB (165–171) |
| NestJS, eager modules        | 1 s             | 8                 | 303 ms (285–306)                            | 2.00 ms (0.82–2.93)       | 2.54 ms (1.61–3.99)   | –                      | 31.7 MB           | 176 MB (173–178) |
|                              | 10 s            | 98                | 417 ms (392–474)                            | 1.23 ms (1.09–1.81)       | 2.98 ms (2.04–4.36)   | –                      | 32.0 MB           | 177 MB (174–179) |
|                              | 30 s            | 298               | 733 ms (620–795)                            | 1.45 ms (1.07–1.70)       | 2.88 ms (2.29–3.79)   | –                      | 32.2 MB           | 179 MB (177–181) |
|                              | 60 s            | 598               | 994 ms (906–1,295)                          | 1.08 ms (0.75–1.71)       | 2.88 ms (2.72–3.59)   | –                      | 32.4 MB           | 189 MB (171–190) |
| NestJS, `LazyModuleLoader`   | 1 s             | 8                 | 225 ms (213–290)                            | 1.45 ms (1.04–3.84)       | 12.33 ms (5.21–14.20) | –                      | 20.8 MB           | 146 MB (145–146) |
|                              | 10 s            | 98                | 392 ms (275–472)                            | 1.49 ms (0.69–2.50)       | 5.30 ms (2.00–10.50)  | –                      | 21.2 MB           | 148 MB           |
|                              | 30 s            | 298               | 711 ms (476–804)                            | 1.40 ms (0.72–2.03)       | 3.85 ms (2.90–4.13)   | –                      | 21.4 MB           | 154 MB (152–155) |
|                              | 60 s            | 598               | 1,103 ms (782–1,415)                        | 1.33 ms (0.75–2.08)       | 3.64 ms (2.61–3.68)   | –                      | 21.7 MB           | 168 MB (165–170) |

#### The first minute, like with like

| Build, measure (Leyyo / NestJS; ms, MB)         | Eager: Leyyo / NestJS                  | Lazy: `@Lazy()` / `LazyModuleLoader`   | Lazy: units / `LazyModuleLoader`       |
| ----------------------------------------------- | -------------------------------------- | -------------------------------------- | -------------------------------------- |
| plain `node dist`, the waking request (rentals) | equal (+24%, −88 to +63): 784 / 1026   | +32% (+19 to +60): 165 / 242           | +21% (+8 to +56): 190 / 242            |
| plain `node dist`, time answering at 1 s        | equal (+23%, −85 to +60): 793 / 1026   | +21% (+7 to +55): 252 / 319            | equal (+15%, −16 to +49): 270 / 319    |
| plain `node dist`, time answering at 10 s       | equal (+17%, −79 to +41): 945 / 1145   | equal (+11%, −7 to +36): 464 / 522     | equal (+13%, −13 to +37): 452 / 522    |
| plain `node dist`, time answering at 30 s       | equal (+18%, −49 to +32): 1143 / 1388  | equal (+1%, −37 to +27): 928 / 938     | equal (+9%, −53 to +24): 856 / 938     |
| plain `node dist`, time answering at 60 s       | equal (+2%, −30 to +23): 1756 / 1792   | equal (+1%, −35 to +16): 1440 / 1456   | equal (+2%, −54 to +19): 1424 / 1456   |
| plain `node dist`, p50 at 60 s                  | equal (−35%, −142 to +62): 1.71 / 1.27 | equal (+0%, −74 to +19): 1.96 / 1.97   | equal (−0%, −105 to +33): 1.97 / 1.97  |
| plain `node dist`, p99 at 60 s                  | equal (−27%, −79 to +1): 4.22 / 3.31   | −22% (−81 to −4): 4.47 / 3.68          | equal (−30%, −49 to +7): 4.78 / 3.68   |
| plain `node dist`, heap at 60 s                 | +4%: 45.8 / 47.9                       | +9%: 22.4 / 24.5                       | +6%: 23.0 / 24.5                       |
| plain `node dist`, RSS at 1 s                   | equal (+2%, −1 to +4): 179 / 182       | +8% (+2 to +10): 114 / 125             | +8% (+4 to +10): 114 / 125             |
| plain `node dist`, RSS at 60 s                  | equal (−6%, −9 to +3): 209 / 198       | equal (+1%, −4 to +6): 141 / 143       | equal (+4%, −1 to +7): 138 / 143       |
| bundled, one file, the waking request (rentals) | equal (+7%, −3 to +12): 267 / 287      | equal (−3%, −10 to +23): 213 / 208     | equal (−3%, −10 to +21): 213 / 208     |
| bundled, one file, time answering at 1 s        | equal (+2%, −6 to +8): 295 / 303       | equal (−11%, −19 to +19): 250 / 225    | equal (−9%, −19 to +23): 246 / 225     |
| bundled, one file, time answering at 10 s       | equal (−5%, −45 to +14): 439 / 417     | equal (−18%, −91 to +22): 461 / 392    | equal (−18%, −80 to +36): 461 / 392    |
| bundled, one file, time answering at 30 s       | equal (−7%, −75 to +3): 783 / 733      | equal (−9%, −129 to +10): 777 / 711    | equal (−25%, −110 to +37): 893 / 711   |
| bundled, one file, time answering at 60 s       | equal (−42%, −94 to +11): 1411 / 994   | equal (−27%, −112 to +23): 1397 / 1103 | equal (−24%, −119 to +48): 1363 / 1103 |
| bundled, one file, p50 at 60 s                  | equal (−72%, −251 to +21): 1.85 / 1.07 | equal (−41%, −249 to +36): 1.88 / 1.33 | equal (−39%, −230 to +64): 1.85 / 1.33 |
| bundled, one file, p99 at 60 s                  | −47% (−62 to −9): 4.24 / 2.88          | −21% (−73 to −1): 4.39 / 3.64          | equal (−7%, −60 to +32): 3.90 / 3.64   |
| bundled, one file, heap at 60 s                 | −1%: 32.7 / 32.4                       | +2%: 21.2 / 21.7                       | +2%: 21.3 / 21.7                       |
| bundled, one file, RSS at 1 s                   | −5% (−8 to −1): 185 / 176              | equal (−2%, −4 to +0): 149 / 146       | −3% (−5 to −2): 150 / 146              |
| bundled, one file, RSS at 60 s                  | −9% (−24 to −6): 207 / 189             | equal (+0%, −4 to +5): 167 / 168       | equal (+0%, −3 to +3): 167 / 168       |

Every run and every request: `results/first-minute-2026-12-10.json`; the run took 4,559 s.

### One vCPU, 512 MB and 1024 MB

Measured on 2026-12-11 with the command of "On a function-shaped machine", once per limit: with
`--memory=512m` from 11:54 to 13:14 local time (4,782 s) and with `--memory=1024m` from 13:14 to
14:32 (4,715 s). A Linux arm64 container of the image `node:24.22.1` on the developer machine's
Docker, `--cpus=1`, the repository mounted read-only with the build made on the host. The results
files are `results/first-minute-2026-12-11-linux-1cpu-512m.json` and
`results/first-minute-2026-12-11-linux-1cpu-1024m.json`; each carries the limits the command read in
the container (`memory.max` 536,870,912 and 1,073,741,824 bytes, `cpu.max` `100000 100000`), and the
cgroup's `memory.current` at every point of every minute.

The conditions, as they were:

- **Newer Leyyo packages than the run on the developer machine.** These two runs are on
  `@leyyo/core` 2.0.184, `@leyyo/server` 2.0.92 and `@leyyo/server-node` 2.0.26; the tables of "On
  the developer machine" are on 2.0.180, 2.0.87 and 2.0.25. NestJS and every other package are the
  same. So Leyyo against NestJS inside one of these runs is like with like, and a number of a
  container set beside the developer machine's mixes the machine with the versions; where this
  section does that, it says so.
- **The host was not idle.** Its load average was about 4.7 at the start of the first run and 3.2 at
  its end, and 5.0 at the end of the second, on 16 CPUs; beside the runs single test files ran on
  the host at the lowest priority, one process at a time. No other container ran.
- **The measuring command shares the one vCPU with the application.** While a process starts, the
  command asks again every 2 ms; during the minute it sends a request every 100 ms and reads the
  answer. Its share is inside every time below, on both sides; a row that starts for longer is asked
  for longer.
- **One run per limit**, with the counts of the developer machine: 20 processes per cell for the
  waking request, 5 minutes per row for the times and 2 for the modules and the heap.
- **Nothing failed.** The command stops at the first answer that is not 200 and at the first process
  that exits; both runs ended with exit code 0. Each started 1,000 processes for the waking request
  and 70 for the minutes; the 50 minutes of the times answered 29,742 requests in the first run and
  29,780 in the second. No process was killed for memory ("Memory against the limit" below).

How even the runs are, read from the single runs in the results files. One vCPU is not the 16 of the
developer machine: the 20 runs of a waking cell lie 73 to 716 ms apart as plain files and 26 to 231
ms apart from a bundle, where they lay 10 to 38 ms apart there. So ranges that were apart there
overlap here at the same or a larger distance of the medians, and "equal" below often stands over
medians that differ by more than any "ahead" of the developer machine. Single runs far out: 1,642 ms
on Leyyo's plain eager row (`/ping`, 512 MB; the next slowest 1,224 ms), 1,321 ms on the same cell
with 1024 MB (next 1,060 ms), and 584, 599 and 565 ms on Leyyo's bundled eager row with 1024 MB
(`/ping`, rentals, admin; next 462, 460 and 487 ms); none of them decides a verdict, the ranges
overlap without them. In the minutes of the 512 MB run the plain waking request of both eager rows
has one run far out, in the same round, the fifth: 2,313 ms on Leyyo (the other four 1,078 to 1,227
ms) and 1,969 ms on NestJS (1,203 to 1,500 ms); and Leyyo's plain `@Lazy()` row has one of 600 ms
(the other four 248 to 350 ms), in the minute whose slowest request took 251 ms where the other four
took 73 to 95 ms. The rows that rest on these three get no verdict below. As on the developer
machine the level of the later requests follows the round: in 13 of the 20 rows of the two runs the
first minute measured is the slowest of the five, and in 19 the slowest or the second slowest.

The tables are the command's own, one set per run; "The packages" is left out, it is the table of
"On the developer machine" (the same build).

Node.js 24.22.1, linux arm64, unknown, 1 CPUs, memory limit 512 MB, cpu.max 100000 100000; `@leyyo/core` 2.0.184, `@leyyo/server` 2.0.92; `@nestjs/core` 12.6.3 on Express; esbuild 0.28.2; 20 fresh processes per cell for the waking request and 5 more for the memory; 5 minutes per row for the times and 2 more for the memory, 10 requests a second; median (min–max), a single value when every run gave the same.

#### 512 MB: the waking request, plain `node dist`: spawn to the answer

| Row                          | `/ping` (no area)      | rentals (luxon)        | billing (stripe)       | admin (exceljs)        |
| ---------------------------- | ---------------------- | ---------------------- | ---------------------- | ---------------------- |
| Leyyo, eager controllers     | 1,039 ms (927–1,642)   | 1,051 ms (924–1,274)   | 1,058 ms (911–1,186)   | 1,080 ms (966–1,244)   |
| Leyyo, `@Lazy()` controllers | 282 ms (214–312)       | 293 ms (238–330)       | 342 ms (276–453)       | 568 ms (499–686)       |
| Leyyo, units (`lazyEntry`)   | 282 ms (232–337)       | 306 ms (250–380)       | 371 ms (327–515)       | 598 ms (516–710)       |
| NestJS, eager modules        | 1,243 ms (1,078–1,517) | 1,211 ms (1,117–1,448) | 1,231 ms (1,153–1,526) | 1,312 ms (1,132–1,459) |
| NestJS, `LazyModuleLoader`   | 525 ms (437–641)       | 505 ms (444–622)       | 561 ms (481–692)       | 781 ms (712–949)       |

#### 512 MB: after the waking request, plain `node dist`: memory

Modules loaded, area packages of the twenty, heap after a full collection, RSS from outside the process (medians).

| Row                          | `/ping` (no area)          | rentals (luxon)            | billing (stripe)           | admin (exceljs)            |
| ---------------------------- | -------------------------- | -------------------------- | -------------------------- | -------------------------- |
| Leyyo, eager controllers     | 1,921, 20, 42.9 MB, 121 MB | 1,921, 20, 43.0 MB, 121 MB | 1,921, 20, 43.2 MB, 121 MB | 1,921, 20, 43.6 MB, 126 MB |
| Leyyo, `@Lazy()` controllers | 147, 0, 16.2 MB, 88 MB     | 150, 1, 17.2 MB, 89 MB     | 368, 1, 19.5 MB, 91 MB     | 820, 1, 24.8 MB, 101 MB    |
| Leyyo, units (`lazyEntry`)   | 167, 0, 17.0 MB, 88 MB     | 169, 1, 17.9 MB, 89 MB     | 387, 1, 20.2 MB, 91 MB     | 839, 1, 25.5 MB, 102 MB    |
| NestJS, eager modules        | 2,579, 20, 45.5 MB, 126 MB | 2,579, 20, 45.5 MB, 126 MB | 2,579, 20, 45.5 MB, 125 MB | 2,579, 20, 44.9 MB, 130 MB |
| NestJS, `LazyModuleLoader`   | 866, 0, 18.6 MB, 90 MB     | 869, 1, 19.4 MB, 91 MB     | 1,087, 1, 21.8 MB, 93 MB   | 1,497, 1, 26.7 MB, 101 MB  |

#### 512 MB: the waking request, bundled, one file: spawn to the answer

| Row                          | `/ping` (no area) | rentals (luxon)  | billing (stripe) | admin (exceljs)  |
| ---------------------------- | ----------------- | ---------------- | ---------------- | ---------------- |
| Leyyo, eager controllers     | 456 ms (400–494)  | 480 ms (429–560) | 475 ms (416–510) | 487 ms (432–514) |
| Leyyo, `@Lazy()` controllers | 295 ms (244–352)  | 305 ms (279–349) | 305 ms (283–359) | 371 ms (316–443) |
| Leyyo, units (`lazyEntry`)   | 306 ms (285–358)  | 315 ms (289–409) | 314 ms (297–367) | 388 ms (327–439) |
| NestJS, eager modules        | 476 ms (415–554)  | 441 ms (408–509) | 441 ms (398–474) | 473 ms (428–508) |
| NestJS, `LazyModuleLoader`   | 292 ms (236–316)  | 283 ms (230–306) | 282 ms (234–298) | 338 ms (300–372) |

#### 512 MB: after the waking request, bundled, one file: memory

Heap after a full collection, RSS from outside the process (medians); a bundle is one file, so its module count says nothing.

| Row                          | `/ping` (no area) | rentals (luxon) | billing (stripe) | admin (exceljs) |
| ---------------------------- | ----------------- | --------------- | ---------------- | --------------- |
| Leyyo, eager controllers     | 30.7 MB, 144 MB   | 30.8 MB, 144 MB | 31.0 MB, 144 MB  | 31.2 MB, 146 MB |
| Leyyo, `@Lazy()` controllers | 18.0 MB, 118 MB   | 18.5 MB, 119 MB | 19.1 MB, 120 MB  | 22.4 MB, 125 MB |
| Leyyo, units (`lazyEntry`)   | 18.3 MB, 119 MB   | 18.7 MB, 120 MB | 19.4 MB, 121 MB  | 22.7 MB, 126 MB |
| NestJS, eager modules        | 31.3 MB, 143 MB   | 31.4 MB, 143 MB | 31.3 MB, 143 MB  | 31.8 MB, 147 MB |
| NestJS, `LazyModuleLoader`   | 19.5 MB, 116 MB   | 19.8 MB, 116 MB | 20.3 MB, 116 MB  | 22.8 MB, 127 MB |

#### 512 MB: the waking request, like with like

| Build, first request                 | Eager: Leyyo / NestJS                      | Lazy: `@Lazy()` / `LazyModuleLoader`   | Lazy: units / `LazyModuleLoader`       |
| ------------------------------------ | ------------------------------------------ | -------------------------------------- | -------------------------------------- |
| plain `node dist`, `/ping` (no area) | equal (+16%, −52 to +39): 1,039 / 1,243 ms | +46% (+29 to +67): 282 / 525 ms        | +46% (+23 to +64): 282 / 525 ms        |
| plain `node dist`, rentals (luxon)   | equal (+13%, −14 to +36): 1,051 / 1,211 ms | +42% (+26 to +62): 293 / 505 ms        | +39% (+14 to +60): 306 / 505 ms        |
| plain `node dist`, billing (stripe)  | equal (+14%, −3 to +40): 1,058 / 1,231 ms  | +39% (+6 to +60): 342 / 561 ms         | equal (+34%, −7 to +53): 371 / 561 ms  |
| plain `node dist`, admin (exceljs)   | equal (+18%, −10 to +34): 1,080 / 1,312 ms | +27% (+4 to +47): 568 / 781 ms         | +23% (+0 to +46): 598 / 781 ms         |
| bundled, one file, `/ping` (no area) | equal (+4%, −19 to +28): 456 / 476 ms      | equal (−1%, −49 to +23): 295 / 292 ms  | equal (−5%, −51 to +10): 306 / 292 ms  |
| bundled, one file, rentals (luxon)   | equal (−9%, −37 to +16): 480 / 441 ms      | equal (−8%, −51 to +9): 305 / 283 ms   | equal (−11%, −77 to +5): 315 / 283 ms  |
| bundled, one file, billing (stripe)  | equal (−8%, −28 to +12): 475 / 441 ms      | equal (−8%, −53 to +5): 305 / 282 ms   | equal (−11%, −57 to +0): 314 / 282 ms  |
| bundled, one file, admin (exceljs)   | equal (−3%, −20 to +15): 487 / 473 ms      | equal (−10%, −48 to +15): 371 / 338 ms | equal (−15%, −47 to +12): 388 / 338 ms |

#### 512 MB: plain against bundled, each row against itself

(plain − bundled) / plain of the medians, positive when the bundle is faster.

| Row                          | `/ping` (no area)                     | rentals (luxon)                       | billing (stripe)                       | admin (exceljs)                   |
| ---------------------------- | ------------------------------------- | ------------------------------------- | -------------------------------------- | --------------------------------- |
| Leyyo, eager controllers     | +56% (+47 to +76): 1,039 → 456 ms     | +54% (+39 to +66): 1,051 → 480 ms     | +55% (+44 to +65): 1,058 → 475 ms      | +55% (+47 to +65): 1,080 → 487 ms |
| Leyyo, `@Lazy()` controllers | equal (−4%, −64 to +22): 282 → 295 ms | equal (−4%, −46 to +16): 293 → 305 ms | equal (+11%, −30 to +38): 342 → 305 ms | +35% (+11 to +54): 568 → 371 ms   |
| Leyyo, units (`lazyEntry`)   | equal (−9%, −54 to +15): 282 → 306 ms | equal (−3%, −63 to +24): 306 → 315 ms | equal (+15%, −12 to +42): 371 → 314 ms | +35% (+15 to +54): 598 → 388 ms   |
| NestJS, eager modules        | +62% (+49 to +73): 1,243 → 476 ms     | +64% (+54 to +72): 1,211 → 441 ms     | +64% (+59 to +74): 1,231 → 441 ms      | +64% (+55 to +71): 1,312 → 473 ms |
| NestJS, `LazyModuleLoader`   | +44% (+28 to +63): 525 → 292 ms       | +44% (+31 to +63): 505 → 283 ms       | +50% (+38 to +66): 561 → 282 ms        | +57% (+48 to +68): 781 → 338 ms   |

#### 512 MB: the first minute, plain `node dist`

| Row                          | After the spawn | Requests answered | Time answering, the waking request included | p50 of the later requests | p99                     | Modules, area packages | Heap after `gc()` | RSS              |
| ---------------------------- | --------------- | ----------------- | ------------------------------------------- | ------------------------- | ----------------------- | ---------------------- | ----------------- | ---------------- |
| Leyyo, eager controllers     | 1 s             | 1                 | 1,132 ms (1,078–2,313)                      | –                         | –                       | 1,921, 20              | 43.0 MB           | 123 MB (121–123) |
|                              | 10 s            | 89                | 1,441 ms (1,369–2,466)                      | 3.14 ms (1.90–3.56)       | 5.97 ms (5.07–10.33)    | 1,921, 20              | 43.4 MB           | 125 MB (123–125) |
|                              | 30 s            | 289               | 1,950 ms (1,822–2,865)                      | 2.37 ms (1.91–3.12)       | 5.38 ms (4.41–6.08)     | 1,921, 20              | 43.1 MB           | 125 MB (124–126) |
|                              | 60 s            | 589               | 2,693 ms (2,481–3,552)                      | 2.35 ms (2.01–2.70)       | 5.30 ms (4.66–5.62)     | 1,921, 20              | 43.6 MB           | 135 MB (134–137) |
| Leyyo, `@Lazy()` controllers | 1 s             | 8                 | 395 ms (348–871)                            | 3.19 ms (2.92–9.32)       | 89.71 ms (68.76–244.17) | 375, 3                 | 20.8 MB           | 92 MB (91–92)    |
|                              | 10 s            | 98                | 668 ms (513–1,144)                          | 2.53 ms (1.77–3.10)       | 16.23 ms (11.00–32.96)  | 375, 3                 | 21.3 MB           | 93 MB (92–94)    |
|                              | 30 s            | 298               | 1,102 ms (960–1,687)                        | 2.40 ms (2.02–2.93)       | 5.86 ms (4.91–6.56)     | 375, 3                 | 21.7 MB           | 97 MB (96–97)    |
|                              | 60 s            | 598               | 1,935 ms (1,647–2,266)                      | 2.27 ms (1.83–2.85)       | 5.77 ms (4.98–6.04)     | 375, 3                 | 22.1 MB           | 111 MB (107–117) |
| Leyyo, units (`lazyEntry`)   | 1 s             | 7                 | 413 ms (385–451)                            | 4.80 ms (3.34–5.25)       | 81.89 ms (62.98–88.72)  | 392, 3                 | 21.3 MB           | 93 MB (92–93)    |
|                              | 10 s            | 97                | 672 ms (583–746)                            | 2.37 ms (2.09–3.29)       | 13.14 ms (11.36–14.54)  | 392, 3                 | 21.9 MB           | 94 MB (93–96)    |
|                              | 30 s            | 297               | 1,130 ms (980–1,331)                        | 2.20 ms (1.87–2.95)       | 7.44 ms (5.28–8.47)     | 392, 3                 | 22.3 MB           | 97 MB (96–97)    |
|                              | 60 s            | 597               | 1,933 ms (1,713–1,938)                      | 2.43 ms (2.01–2.59)       | 5.46 ms (4.74–5.67)     | 392, 3                 | 22.7 MB           | 110 MB (109–110) |
| NestJS, eager modules        | 1 s             | 1                 | 1,276 ms (1,203–1,969)                      | –                         | –                       | 2,579, 20              | 44.9 MB           | 125 MB           |
|                              | 10 s            | 88                | 1,510 ms (1,440–2,093)                      | 2.62 ms (1.41–2.70)       | 4.35 ms (2.97–4.66)     | 2,579, 20              | 44.8 MB           | 126 MB (125–128) |
|                              | 30 s            | 288               | 2,016 ms (1,912–2,427)                      | 2.27 ms (1.47–2.61)       | 4.29 ms (4.21–4.67)     | 2,579, 20              | 44.8 MB           | 126 MB (125–128) |
|                              | 60 s            | 588               | 2,570 ms (2,557–2,917)                      | 2.14 ms (1.52–2.34)       | 4.33 ms (4.11–4.56)     | 2,579, 20              | 45.1 MB           | 132 MB (131–137) |
| NestJS, `LazyModuleLoader`   | 1 s             | 6                 | 586 ms (554–634)                            | 3.12 ms (2.25–5.32)       | 87.10 ms (70.03–117.74) | 1,094, 3               | 22.8 MB           | 94 MB (94–95)    |
|                              | 10 s            | 96                | 835 ms (730–907)                            | 2.72 ms (1.58–3.10)       | 12.47 ms (9.68–15.80)   | 1,094, 3               | 23.3 MB           | 95 MB            |
|                              | 30 s            | 296               | 1,332 ms (1,107–1,473)                      | 2.47 ms (1.73–2.99)       | 5.23 ms (4.59–6.29)     | 1,094, 3               | 23.5 MB           | 96 MB (95–96)    |
|                              | 60 s            | 596               | 2,079 ms (1,743–2,218)                      | 2.45 ms (1.88–2.85)       | 4.57 ms (4.52–5.05)     | 1,094, 3               | 23.7 MB           | 103 MB (103–104) |

#### 512 MB: the first minute, bundled, one file

| Row                          | After the spawn | Requests answered | Time answering, the waking request included | p50 of the later requests | p99                    | Modules, area packages | Heap after `gc()` | RSS              |
| ---------------------------- | --------------- | ----------------- | ------------------------------------------- | ------------------------- | ---------------------- | ---------------------- | ----------------- | ---------------- |
| Leyyo, eager controllers     | 1 s             | 6                 | 486 ms (462–510)                            | 4.60 ms (3.01–5.62)       | 14.10 ms (9.32–14.86)  | –                      | 31.2 MB           | 144 MB (143–145) |
|                              | 10 s            | 96                | 786 ms (643–810)                            | 3.10 ms (2.07–3.72)       | 7.82 ms (4.02–10.13)   | –                      | 31.9 MB           | 146 MB (144–148) |
|                              | 30 s            | 296               | 1,224 ms (1,153–1,498)                      | 2.47 ms (2.06–3.45)       | 6.27 ms (5.32–7.60)    | –                      | 32.3 MB           | 152 MB (149–154) |
|                              | 60 s            | 596               | 1,979 ms (1,734–2,466)                      | 2.40 ms (2.00–3.24)       | 5.62 ms (4.88–6.73)    | –                      | 32.7 MB           | 161 MB (154–163) |
| Leyyo, `@Lazy()` controllers | 1 s             | 8                 | 326 ms (322–364)                            | 4.47 ms (3.02–5.93)       | 18.87 ms (14.16–23.67) | –                      | 19.9 MB           | 121 MB (121–122) |
|                              | 10 s            | 98                | 581 ms (500–683)                            | 2.60 ms (1.88–3.63)       | 7.08 ms (5.45–9.43)    | –                      | 20.4 MB           | 123 MB (122–124) |
|                              | 30 s            | 298               | 1,066 ms (1,045–1,184)                      | 2.42 ms (2.17–2.98)       | 5.54 ms (5.44–7.39)    | –                      | 20.8 MB           | 126 MB (125–127) |
|                              | 60 s            | 598               | 1,825 ms (1,651–1,993)                      | 2.50 ms (2.14–2.81)       | 5.36 ms (4.88–6.07)    | –                      | 21.2 MB           | 135 MB (135–136) |
| Leyyo, units (`lazyEntry`)   | 1 s             | 7                 | 334 ms (322–368)                            | 4.71 ms (2.94–5.71)       | 19.96 ms (16.49–22.15) | –                      | 20.0 MB           | 121 MB (121–122) |
|                              | 10 s            | 97                | 631 ms (508–656)                            | 2.93 ms (1.98–3.54)       | 6.70 ms (3.85–7.50)    | –                      | 20.6 MB           | 122 MB (122–123) |
|                              | 30 s            | 297               | 1,143 ms (887–1,261)                        | 2.75 ms (1.83–3.22)       | 5.35 ms (3.91–6.18)    | –                      | 21.0 MB           | 125 MB (124–127) |
|                              | 60 s            | 597               | 1,875 ms (1,602–1,919)                      | 2.56 ms (2.02–2.72)       | 5.17 ms (4.74–5.60)    | –                      | 21.4 MB           | 136 MB (135–136) |
| NestJS, eager modules        | 1 s             | 6                 | 449 ms (436–458)                            | 3.45 ms (2.16–4.22)       | 3.88 ms (2.19–5.24)    | –                      | 31.5 MB           | 145 MB (144–146) |
|                              | 10 s            | 96                | 622 ms (602–696)                            | 1.79 ms (1.59–2.80)       | 4.55 ms (3.43–5.31)    | –                      | 31.3 MB           | 146 MB (146–147) |
|                              | 30 s            | 296               | 1,072 ms (895–1,222)                        | 2.13 ms (1.48–2.72)       | 4.49 ms (3.70–5.26)    | –                      | 31.5 MB           | 148 MB (148–149) |
|                              | 60 s            | 596               | 1,676 ms (1,385–1,866)                      | 2.00 ms (1.53–2.46)       | 4.12 ms (3.81–4.79)    | –                      | 31.9 MB           | 152 MB (150–153) |
| NestJS, `LazyModuleLoader`   | 1 s             | 8                 | 289 ms (277–317)                            | 3.53 ms (2.08–4.23)       | 17.33 ms (13.69–21.09) | –                      | 20.8 MB           | 117 MB (117–122) |
|                              | 10 s            | 98                | 490 ms (445–520)                            | 2.29 ms (1.64–2.45)       | 6.16 ms (4.23–7.47)    | –                      | 21.2 MB           | 118 MB (118–123) |
|                              | 30 s            | 298               | 865 ms (797–1,001)                          | 1.89 ms (1.64–2.46)       | 4.31 ms (4.19–4.92)    | –                      | 21.4 MB           | 124 MB (119–124) |
|                              | 60 s            | 598               | 1,466 ms (1,301–1,698)                      | 1.94 ms (1.62–2.44)       | 4.30 ms (4.03–4.73)    | –                      | 21.7 MB           | 132 MB           |

#### 512 MB: the first minute, like with like

| Build, measure (Leyyo / NestJS; ms, MB)         | Eager: Leyyo / NestJS                  | Lazy: `@Lazy()` / `LazyModuleLoader`  | Lazy: units / `LazyModuleLoader`      |
| ----------------------------------------------- | -------------------------------------- | ------------------------------------- | ------------------------------------- |
| plain `node dist`, the waking request (rentals) | equal (+11%, −92 to +45): 1132 / 1276  | equal (+44%, −32 to +51): 279 / 498   | +36% (+24 to +46): 320 / 498          |
| plain `node dist`, time answering at 1 s        | equal (+11%, −92 to +45): 1132 / 1276  | equal (+33%, −57 to +45): 395 / 586   | +30% (+19 to +39): 413 / 586          |
| plain `node dist`, time answering at 10 s       | equal (+5%, −71 to +35): 1441 / 1510   | equal (+20%, −57 to +44): 668 / 835   | equal (+20%, −2 to +36): 672 / 835    |
| plain `node dist`, time answering at 30 s       | equal (+3%, −50 to +25): 1950 / 2016   | equal (+17%, −52 to +35): 1102 / 1332 | equal (+15%, −20 to +33): 1130 / 1332 |
| plain `node dist`, time answering at 60 s       | equal (−5%, −39 to +15): 2693 / 2570   | equal (+7%, −30 to +26): 1935 / 2079  | equal (+7%, −11 to +23): 1933 / 2079  |
| plain `node dist`, p50 at 60 s                  | equal (−10%, −78 to +14): 2.35 / 2.14  | equal (+7%, −52 to +36): 2.27 / 2.45  | equal (+1%, −38 to +29): 2.43 / 2.45  |
| plain `node dist`, p99 at 60 s                  | −22% (−37 to −2): 5.30 / 4.33          | equal (−26%, −34 to +1): 5.77 / 4.57  | equal (−19%, −25 to +6): 5.46 / 4.57  |
| plain `node dist`, heap at 60 s                 | +3% (+3 to +4): 43.6 / 45.1            | +7%: 22.1 / 23.7                      | +4%: 22.7 / 23.7                      |
| plain `node dist`, RSS at 1 s                   | +2% (+1 to +4): 123 / 125              | +3% (+2 to +4): 92 / 94               | +2% (+1 to +3): 93 / 94               |
| plain `node dist`, RSS at 60 s                  | equal (−2%, −5 to +2): 135 / 132       | −7% (−14 to −4): 111 / 103            | −6% (−7 to −6): 110 / 103             |
| bundled, one file, the waking request (rentals) | equal (−5%, −13 to +1): 454 / 432      | equal (−16%, −34 to +2): 294 / 253    | equal (−19%, −38 to +3): 301 / 253    |
| bundled, one file, time answering at 1 s        | −8% (−17 to −1): 486 / 449             | −13% (−31 to −2): 326 / 289           | −15% (−33 to −2): 334 / 289           |
| bundled, one file, time answering at 10 s       | equal (−26%, −35 to +8): 786 / 622     | equal (−19%, −54 to +4): 581 / 490    | equal (−29%, −48 to +2): 631 / 490    |
| bundled, one file, time answering at 30 s       | equal (−14%, −67 to +6): 1224 / 1072   | −23% (−49 to −4): 1066 / 865          | equal (−32%, −58 to +11): 1143 / 865  |
| bundled, one file, time answering at 60 s       | equal (−18%, −78 to +7): 1979 / 1676   | equal (−25%, −53 to +3): 1825 / 1466  | equal (−28%, −47 to +6): 1875 / 1466  |
| bundled, one file, p50 at 60 s                  | equal (−20%, −112 to +19): 2.40 / 2.00 | equal (−29%, −74 to +12): 2.50 / 1.94 | equal (−32%, −68 to +17): 2.56 / 1.94 |
| bundled, one file, p99 at 60 s                  | −36% (−77 to −2): 5.62 / 4.12          | −24% (−51 to −3): 5.36 / 4.30         | −20% (−39 to −0): 5.17 / 4.30         |
| bundled, one file, heap at 60 s                 | −2% (−4 to −1): 32.7 / 31.9            | +2%: 21.2 / 21.7                      | +1%: 21.4 / 21.7                      |
| bundled, one file, RSS at 1 s                   | equal (+0%, −1 to +2): 144 / 145       | equal (−3%, −5 to +1): 121 / 117      | equal (−3%, −4 to +1): 121 / 117      |
| bundled, one file, RSS at 60 s                  | −6% (−8 to −1): 161 / 152              | −3% (−3 to −2): 135 / 132             | −3% (−3 to −2): 136 / 132             |

Every run and every request: `results/first-minute-2026-12-11-linux-1cpu-512m.json`; the run took 4,782 s.

Node.js 24.22.1, linux arm64, unknown, 1 CPUs, memory limit 1,024 MB, cpu.max 100000 100000; `@leyyo/core` 2.0.184, `@leyyo/server` 2.0.92; `@nestjs/core` 12.6.3 on Express; esbuild 0.28.2; 20 fresh processes per cell for the waking request and 5 more for the memory; 5 minutes per row for the times and 2 more for the memory, 10 requests a second; median (min–max), a single value when every run gave the same.

#### 1024 MB: the waking request, plain `node dist`: spawn to the answer

| Row                          | `/ping` (no area)      | rentals (luxon)      | billing (stripe)     | admin (exceljs)        |
| ---------------------------- | ---------------------- | -------------------- | -------------------- | ---------------------- |
| Leyyo, eager controllers     | 889 ms (859–1,321)     | 916 ms (789–1,200)   | 898 ms (803–1,098)   | 894 ms (817–1,093)     |
| Leyyo, `@Lazy()` controllers | 252 ms (202–275)       | 254 ms (213–296)     | 321 ms (260–370)     | 499 ms (468–581)       |
| Leyyo, units (`lazyEntry`)   | 242 ms (222–308)       | 295 ms (224–363)     | 336 ms (301–394)     | 540 ms (489–652)       |
| NestJS, eager modules        | 1,054 ms (1,001–1,258) | 1,054 ms (992–1,285) | 1,064 ms (987–1,294) | 1,128 ms (1,008–1,455) |
| NestJS, `LazyModuleLoader`   | 451 ms (417–617)       | 435 ms (399–610)     | 492 ms (449–610)     | 662 ms (625–884)       |

#### 1024 MB: after the waking request, plain `node dist`: memory

Modules loaded, area packages of the twenty, heap after a full collection, RSS from outside the process (medians).

| Row                          | `/ping` (no area)          | rentals (luxon)            | billing (stripe)           | admin (exceljs)            |
| ---------------------------- | -------------------------- | -------------------------- | -------------------------- | -------------------------- |
| Leyyo, eager controllers     | 1,921, 20, 43.1 MB, 152 MB | 1,921, 20, 43.2 MB, 151 MB | 1,921, 20, 43.4 MB, 151 MB | 1,921, 20, 43.9 MB, 154 MB |
| Leyyo, `@Lazy()` controllers | 147, 0, 16.4 MB, 103 MB    | 150, 1, 17.4 MB, 104 MB    | 368, 1, 19.8 MB, 105 MB    | 820, 1, 25.0 MB, 115 MB    |
| Leyyo, units (`lazyEntry`)   | 167, 0, 17.3 MB, 104 MB    | 169, 1, 18.1 MB, 105 MB    | 387, 1, 20.4 MB, 108 MB    | 839, 1, 25.7 MB, 118 MB    |
| NestJS, eager modules        | 2,579, 20, 45.7 MB, 155 MB | 2,579, 20, 45.7 MB, 155 MB | 2,579, 20, 45.6 MB, 155 MB | 2,579, 20, 46.4 MB, 157 MB |
| NestJS, `LazyModuleLoader`   | 866, 0, 18.8 MB, 104 MB    | 869, 1, 19.6 MB, 105 MB    | 1,087, 1, 22.0 MB, 107 MB  | 1,497, 1, 26.9 MB, 119 MB  |

#### 1024 MB: the waking request, bundled, one file: spawn to the answer

| Row                          | `/ping` (no area) | rentals (luxon)  | billing (stripe) | admin (exceljs)  |
| ---------------------------- | ----------------- | ---------------- | ---------------- | ---------------- |
| Leyyo, eager controllers     | 396 ms (353–584)  | 409 ms (370–599) | 405 ms (388–540) | 413 ms (393–565) |
| Leyyo, `@Lazy()` controllers | 277 ms (234–336)  | 282 ms (232–312) | 292 ms (275–301) | 348 ms (306–413) |
| Leyyo, units (`lazyEntry`)   | 274 ms (245–342)  | 295 ms (241–349) | 297 ms (249–310) | 356 ms (316–394) |
| NestJS, eager modules        | 396 ms (382–460)  | 380 ms (343–411) | 375 ms (324–411) | 406 ms (380–472) |
| NestJS, `LazyModuleLoader`   | 236 ms (220–277)  | 265 ms (224–306) | 260 ms (225–325) | 300 ms (280–375) |

#### 1024 MB: after the waking request, bundled, one file: memory

Heap after a full collection, RSS from outside the process (medians); a bundle is one file, so its module count says nothing.

| Row                          | `/ping` (no area) | rentals (luxon) | billing (stripe) | admin (exceljs) |
| ---------------------------- | ----------------- | --------------- | ---------------- | --------------- |
| Leyyo, eager controllers     | 30.7 MB, 158 MB   | 30.8 MB, 158 MB | 31.0 MB, 158 MB  | 31.4 MB, 159 MB |
| Leyyo, `@Lazy()` controllers | 18.0 MB, 128 MB   | 18.5 MB, 128 MB | 19.1 MB, 129 MB  | 22.6 MB, 132 MB |
| Leyyo, units (`lazyEntry`)   | 18.3 MB, 130 MB   | 18.7 MB, 131 MB | 19.4 MB, 132 MB  | 22.9 MB, 138 MB |
| NestJS, eager modules        | 31.3 MB, 151 MB   | 31.4 MB, 151 MB | 31.3 MB, 151 MB  | 32.0 MB, 156 MB |
| NestJS, `LazyModuleLoader`   | 19.4 MB, 121 MB   | 19.7 MB, 122 MB | 20.3 MB, 122 MB  | 23.0 MB, 132 MB |

#### 1024 MB: the waking request, like with like

| Build, first request                 | Eager: Leyyo / NestJS                    | Lazy: `@Lazy()` / `LazyModuleLoader`   | Lazy: units / `LazyModuleLoader`       |
| ------------------------------------ | ---------------------------------------- | -------------------------------------- | -------------------------------------- |
| plain `node dist`, `/ping` (no area) | equal (+16%, −32 to +32): 889 / 1,054 ms | +44% (+34 to +67): 252 / 451 ms        | +46% (+26 to +64): 242 / 451 ms        |
| plain `node dist`, rentals (luxon)   | equal (+13%, −21 to +39): 916 / 1,054 ms | +42% (+26 to +65): 254 / 435 ms        | +32% (+9 to +63): 295 / 435 ms         |
| plain `node dist`, billing (stripe)  | equal (+16%, −11 to +38): 898 / 1,064 ms | +35% (+18 to +57): 321 / 492 ms        | +32% (+12 to +51): 336 / 492 ms        |
| plain `node dist`, admin (exceljs)   | equal (+21%, −8 to +44): 894 / 1,128 ms  | +25% (+7 to +47): 499 / 662 ms         | equal (+18%, −4 to +45): 540 / 662 ms  |
| bundled, one file, `/ping` (no area) | equal (+0%, −53 to +23): 396 / 396 ms    | equal (−18%, −53 to +15): 277 / 236 ms | equal (−16%, −56 to +11): 274 / 236 ms |
| bundled, one file, rentals (luxon)   | equal (−7%, −75 to +10): 409 / 380 ms    | equal (−7%, −39 to +24): 282 / 265 ms  | equal (−11%, −56 to +21): 295 / 265 ms |
| bundled, one file, billing (stripe)  | equal (−8%, −66 to +6): 405 / 375 ms     | equal (−12%, −34 to +15): 292 / 260 ms | equal (−14%, −38 to +23): 297 / 260 ms |
| bundled, one file, admin (exceljs)   | equal (−2%, −49 to +17): 413 / 406 ms    | equal (−16%, −48 to +19): 348 / 300 ms | equal (−19%, −41 to +16): 356 / 300 ms |

#### 1024 MB: plain against bundled, each row against itself

(plain − bundled) / plain of the medians, positive when the bundle is faster.

| Row                          | `/ping` (no area)                      | rentals (luxon)                        | billing (stripe)                      | admin (exceljs)                   |
| ---------------------------- | -------------------------------------- | -------------------------------------- | ------------------------------------- | --------------------------------- |
| Leyyo, eager controllers     | +55% (+32 to +73): 889 → 396 ms        | +55% (+24 to +69): 916 → 409 ms        | +55% (+33 to +65): 898 → 405 ms       | +54% (+31 to +64): 894 → 413 ms   |
| Leyyo, `@Lazy()` controllers | equal (−10%, −66 to +15): 252 → 277 ms | equal (−11%, −46 to +22): 254 → 282 ms | equal (+9%, −16 to +26): 321 → 292 ms | +30% (+12 to +47): 499 → 348 ms   |
| Leyyo, units (`lazyEntry`)   | equal (−13%, −54 to +20): 242 → 274 ms | equal (−0%, −56 to +33): 295 → 295 ms  | equal (+11%, −3 to +37): 336 → 297 ms | +34% (+19 to +52): 540 → 356 ms   |
| NestJS, eager modules        | +62% (+54 to +70): 1,054 → 396 ms      | +64% (+59 to +73): 1,054 → 380 ms      | +65% (+58 to +75): 1,064 → 375 ms     | +64% (+53 to +74): 1,128 → 406 ms |
| NestJS, `LazyModuleLoader`   | +48% (+34 to +64): 451 → 236 ms        | +39% (+23 to +63): 435 → 265 ms        | +47% (+28 to +63): 492 → 260 ms       | +55% (+40 to +68): 662 → 300 ms   |

#### 1024 MB: the first minute, plain `node dist`

| Row                          | After the spawn | Requests answered | Time answering, the waking request included | p50 of the later requests | p99                    | Modules, area packages | Heap after `gc()` | RSS              |
| ---------------------------- | --------------- | ----------------- | ------------------------------------------- | ------------------------- | ---------------------- | ---------------------- | ----------------- | ---------------- |
| Leyyo, eager controllers     | 1 s             | 1                 | 1,030 ms (884–1,085)                        | 4.45 ms                   | 4.45 ms                | 1,921, 20              | 43.2 MB           | 152 MB (151–153) |
|                              | 10 s            | 90                | 1,302 ms (1,241–1,344)                      | 3.21 ms (2.10–3.75)       | 7.48 ms (4.91–11.91)   | 1,921, 20              | 44.2 MB           | 153 MB (152–154) |
|                              | 30 s            | 290               | 1,897 ms (1,852–1,938)                      | 2.94 ms (2.37–3.61)       | 6.14 ms (5.39–7.89)    | 1,921, 20              | 44.6 MB           | 154 MB (153–155) |
|                              | 60 s            | 590               | 2,698 ms (2,481–2,914)                      | 2.63 ms (2.20–3.47)       | 6.08 ms (5.29–7.59)    | 1,921, 20              | 45.0 MB           | 163 MB (161–163) |
| Leyyo, `@Lazy()` controllers | 1 s             | 8                 | 378 ms (355–382)                            | 3.75 ms (2.53–5.26)       | 79.52 ms (70.59–91.82) | 375, 3                 | 21.0 MB           | 105 MB (105–108) |
|                              | 10 s            | 98                | 598 ms (554–667)                            | 2.74 ms (2.10–3.32)       | 11.63 ms (10.18–16.25) | 375, 3                 | 21.5 MB           | 109 MB (107–111) |
|                              | 30 s            | 298               | 1,125 ms (993–1,165)                        | 2.46 ms (1.97–2.64)       | 6.09 ms (5.32–6.92)    | 375, 3                 | 21.9 MB           | 116 MB (114–116) |
|                              | 60 s            | 598               | 1,959 ms (1,696–2,133)                      | 2.65 ms (2.09–2.99)       | 5.46 ms (5.14–5.94)    | 375, 3                 | 22.3 MB           | 127 MB (123–128) |
| Leyyo, units (`lazyEntry`)   | 1 s             | 8                 | 368 ms (345–414)                            | 3.62 ms (3.07–5.21)       | 69.87 ms (61.48–89.34) | 392, 3                 | 21.6 MB           | 107 MB (106–108) |
|                              | 10 s            | 98                | 616 ms (592–692)                            | 2.78 ms (2.24–3.52)       | 9.24 ms (7.53–11.37)   | 392, 3                 | 22.1 MB           | 108 MB (107–110) |
|                              | 30 s            | 298               | 1,125 ms (1,025–1,262)                      | 2.36 ms (2.22–3.15)       | 5.44 ms (4.73–7.12)    | 392, 3                 | 22.5 MB           | 115 MB (112–116) |
|                              | 60 s            | 598               | 1,835 ms (1,778–2,013)                      | 2.33 ms (2.15–2.76)       | 5.32 ms (4.95–6.90)    | 392, 3                 | 22.9 MB           | 126 MB (124–127) |
| NestJS, eager modules        | 1 s             | 1                 | 1,230 ms (1,089–1,247)                      | –                         | –                      | 2,579, 20              | 45.7 MB           | 155 MB (154–157) |
|                              | 10 s            | 88                | 1,377 ms (1,339–1,427)                      | 2.06 ms (1.57–2.74)       | 5.98 ms (3.07–7.64)    | 2,579, 20              | 46.2 MB           | 156 MB (155–157) |
|                              | 30 s            | 288               | 1,868 ms (1,740–1,886)                      | 2.11 ms (1.69–2.65)       | 5.15 ms (3.42–6.07)    | 2,579, 20              | 46.4 MB           | 156 MB (155–157) |
|                              | 60 s            | 588               | 2,423 ms (2,364–2,505)                      | 2.02 ms (1.82–2.26)       | 4.79 ms (3.97–4.95)    | 2,579, 20              | 46.6 MB           | 162 MB (162–163) |
| NestJS, `LazyModuleLoader`   | 1 s             | 5                 | 579 ms (522–622)                            | 3.96 ms (3.41–5.47)       | 78.83 ms (65.57–86.75) | 1,094, 3               | 23.0 MB           | 108 MB           |
|                              | 10 s            | 95                | 823 ms (772–873)                            | 2.86 ms (1.96–3.44)       | 12.33 ms (10.82–14.45) | 1,094, 3               | 23.5 MB           | 112 MB           |
|                              | 30 s            | 295               | 1,294 ms (1,144–1,410)                      | 2.27 ms (1.80–3.06)       | 5.74 ms (5.47–7.27)    | 1,094, 3               | 23.7 MB           | 113 MB           |
|                              | 60 s            | 595               | 1,910 ms (1,784–2,182)                      | 2.11 ms (1.91–2.87)       | 5.38 ms (4.73–6.47)    | 1,094, 3               | 24.0 MB           | 121 MB (120–121) |

#### 1024 MB: the first minute, bundled, one file

| Row                          | After the spawn | Requests answered | Time answering, the waking request included | p50 of the later requests | p99                    | Modules, area packages | Heap after `gc()` | RSS              |
| ---------------------------- | --------------- | ----------------- | ------------------------------------------- | ------------------------- | ---------------------- | ---------------------- | ----------------- | ---------------- |
| Leyyo, eager controllers     | 1 s             | 6                 | 450 ms (423–477)                            | 3.71 ms (2.74–6.54)       | 13.55 ms (8.54–14.68)  | –                      | 31.2 MB           | 158 MB (157–160) |
|                              | 10 s            | 96                | 725 ms (600–802)                            | 3.09 ms (1.97–3.23)       | 7.73 ms (6.58–13.20)   | –                      | 31.9 MB           | 159 MB (158–161) |
|                              | 30 s            | 296               | 1,256 ms (1,117–1,325)                      | 2.74 ms (2.22–3.01)       | 5.61 ms (5.09–7.93)    | –                      | 32.3 MB           | 164 MB (162–166) |
|                              | 60 s            | 596               | 2,016 ms (1,766–2,160)                      | 2.53 ms (2.09–2.97)       | 5.56 ms (4.91–7.91)    | –                      | 32.7 MB           | 169 MB (168–172) |
| Leyyo, `@Lazy()` controllers | 1 s             | 8                 | 327 ms (318–349)                            | 5.34 ms (3.97–5.47)       | 19.08 ms (16.73–22.57) | –                      | 19.8 MB           | 130 MB (129–130) |
|                              | 10 s            | 98                | 599 ms (526–626)                            | 3.11 ms (1.99–3.45)       | 7.25 ms (5.17–8.76)    | –                      | 20.4 MB           | 132 MB (130–133) |
|                              | 30 s            | 298               | 1,080 ms (1,000–1,201)                      | 2.50 ms (2.07–3.00)       | 5.65 ms (4.91–6.55)    | –                      | 20.8 MB           | 135 MB (134–135) |
|                              | 60 s            | 598               | 1,848 ms (1,697–2,007)                      | 2.46 ms (2.19–2.86)       | 5.51 ms (5.11–5.83)    | –                      | 21.2 MB           | 143 MB (142–147) |
| Leyyo, units (`lazyEntry`)   | 1 s             | 8                 | 351 ms (302–358)                            | 3.93 ms (2.89–5.54)       | 18.97 ms (9.74–25.01)  | –                      | 20.0 MB           | 131 MB (130–132) |
|                              | 10 s            | 98                | 590 ms (480–670)                            | 3.01 ms (1.92–3.61)       | 6.77 ms (3.83–8.28)    | –                      | 20.6 MB           | 133 MB (132–133) |
|                              | 30 s            | 298               | 1,104 ms (970–1,332)                        | 2.76 ms (1.95–3.43)       | 5.60 ms (4.85–7.54)    | –                      | 21.0 MB           | 137 MB (135–137) |
|                              | 60 s            | 598               | 1,915 ms (1,718–1,964)                      | 2.73 ms (2.15–2.82)       | 5.49 ms (5.25–6.42)    | –                      | 21.4 MB           | 145 MB (144–146) |
| NestJS, eager modules        | 1 s             | 6                 | 424 ms (408–435)                            | 3.48 ms (1.93–3.84)       | 5.43 ms (2.35–7.58)    | –                      | 31.5 MB           | 153 MB (151–155) |
|                              | 10 s            | 96                | 634 ms (556–661)                            | 2.11 ms (1.58–2.74)       | 5.11 ms (4.46–5.60)    | –                      | 31.9 MB           | 156 MB (156–158) |
|                              | 30 s            | 296               | 1,008 ms (905–1,160)                        | 1.95 ms (1.64–2.49)       | 4.45 ms (4.03–5.70)    | –                      | 32.1 MB           | 161 MB           |
|                              | 60 s            | 596               | 1,529 ms (1,495–1,770)                      | 1.81 ms (1.63–2.30)       | 4.45 ms (3.69–5.14)    | –                      | 32.5 MB           | 164 MB (163–167) |
| NestJS, `LazyModuleLoader`   | 1 s             | 8                 | 286 ms (279–308)                            | 3.33 ms (2.23–3.63)       | 14.63 ms (12.70–17.83) | –                      | 20.8 MB           | 122 MB (122–123) |
|                              | 10 s            | 98                | 475 ms (449–518)                            | 1.79 ms (1.65–2.61)       | 5.89 ms (4.31–6.62)    | –                      | 21.2 MB           | 123 MB (123–124) |
|                              | 30 s            | 298               | 908 ms (859–1,000)                          | 2.10 ms (1.82–2.45)       | 5.05 ms (4.37–5.66)    | –                      | 21.4 MB           | 126 MB (126–131) |
|                              | 60 s            | 598               | 1,499 ms (1,366–1,729)                      | 1.97 ms (1.62–2.49)       | 4.45 ms (4.11–5.04)    | –                      | 21.6 MB           | 139 MB (138–140) |

#### 1024 MB: the first minute, like with like

| Build, measure (Leyyo / NestJS; ms, MB)         | Eager: Leyyo / NestJS                 | Lazy: `@Lazy()` / `LazyModuleLoader`  | Lazy: units / `LazyModuleLoader`      |
| ----------------------------------------------- | ------------------------------------- | ------------------------------------- | ------------------------------------- |
| plain `node dist`, the waking request (rentals) | +16% (+0 to +29): 1030 / 1230         | +47% (+33 to +53): 265 / 502          | +47% (+23 to +53): 265 / 502          |
| plain `node dist`, time answering at 1 s        | +16% (+0 to +29): 1030 / 1230         | +35% (+27 to +43): 378 / 579          | +36% (+21 to +44): 368 / 579          |
| plain `node dist`, time answering at 10 s       | equal (+5%, −0 to +13): 1302 / 1377   | +27% (+14 to +37): 598 / 823          | +25% (+10 to +32): 616 / 823          |
| plain `node dist`, time answering at 30 s       | equal (−2%, −11 to +2): 1897 / 1868   | equal (+13%, −2 to +30): 1125 / 1294  | equal (+13%, −10 to +27): 1125 / 1294 |
| plain `node dist`, time answering at 60 s       | equal (−11%, −23 to +1): 2698 / 2423  | equal (−3%, −20 to +22): 1959 / 1910  | equal (+4%, −13 to +18): 1835 / 1910  |
| plain `node dist`, p50 at 60 s                  | equal (−30%, −91 to +3): 2.63 / 2.02  | equal (−25%, −56 to +27): 2.65 / 2.11 | equal (−10%, −44 to +25): 2.33 / 2.11 |
| plain `node dist`, p99 at 60 s                  | −27% (−91 to −7): 6.08 / 4.79         | equal (−1%, −26 to +21): 5.46 / 5.38  | equal (+1%, −46 to +23): 5.32 / 5.38  |
| plain `node dist`, heap at 60 s                 | +3%: 45.0 / 46.6                      | +7% (+7 to +8): 22.3 / 24.0           | +5% (+4 to +5): 22.9 / 24.0           |
| plain `node dist`, RSS at 1 s                   | +2% (+1 to +4): 152 / 155             | equal (+2%, −1 to +3): 105 / 108      | equal (+1%, −0 to +2): 107 / 108      |
| plain `node dist`, RSS at 60 s                  | equal (−0%, −1 to +1): 163 / 162      | −5% (−6 to −2): 127 / 121             | −4% (−5 to −2): 126 / 121             |
| bundled, one file, the waking request (rentals) | equal (−2%, −16 to +4): 413 / 405     | −7% (−32 to −1): 278 / 259            | −15% (−31 to −1): 298 / 259           |
| bundled, one file, time answering at 1 s        | equal (−6%, −17 to +3): 450 / 424     | −14% (−25 to −3): 327 / 286           | equal (−23%, −28 to +2): 351 / 286    |
| bundled, one file, time answering at 10 s       | equal (−14%, −44 to +9): 725 / 634    | −26% (−40 to −2): 599 / 475           | equal (−24%, −49 to +7): 590 / 475    |
| bundled, one file, time answering at 30 s       | equal (−25%, −46 to +4): 1256 / 1008  | equal (−19%, −40 to +0): 1080 / 908   | equal (−21%, −55 to +3): 1104 / 908   |
| bundled, one file, time answering at 60 s       | equal (−32%, −44 to +0): 2016 / 1529  | equal (−23%, −47 to +2): 1848 / 1499  | equal (−28%, −44 to +1): 1915 / 1499  |
| bundled, one file, p50 at 60 s                  | equal (−39%, −82 to +9): 2.53 / 1.81  | equal (−25%, −76 to +12): 2.46 / 1.97 | equal (−39%, −74 to +14): 2.73 / 1.97 |
| bundled, one file, p99 at 60 s                  | equal (−25%, −115 to +5): 5.56 / 4.45 | −24% (−42 to −1): 5.50 / 4.45         | −23% (−56 to −4): 5.49 / 4.45         |
| bundled, one file, heap at 60 s                 | −1%: 32.7 / 32.5                      | +2%: 21.2 / 21.6                      | +1%: 21.4 / 21.6                      |
| bundled, one file, RSS at 1 s                   | −3% (−6 to −1): 158 / 153             | −6% (−7 to −5): 130 / 122             | −7% (−8 to −6): 131 / 122             |
| bundled, one file, RSS at 60 s                  | −3% (−5 to −0): 169 / 164             | −2% (−6 to −1): 143 / 139             | −4% (−6 to −3): 145 / 139             |

Every run and every request: `results/first-minute-2026-12-11-linux-1cpu-1024m.json`; the run took 4,715 s.

#### Memory against the limit

Read from the two results files: the five minutes of the times of each row, median (min–max). RSS is
the application's (`/proc/<pid>/status`); `memory.current` is the cgroup's, so it counts the whole
container: the application, the measuring command (a Node.js process of its own) and the file pages
charged to the container.

| Row                          | Build   | 512 MB: RSS at 1 s | RSS at 60 s      | `memory.current` at 1 s | at 60 s          | 1024 MB: RSS at 1 s | RSS at 60 s      | `memory.current` at 1 s | at 60 s          |
| ---------------------------- | ------- | ------------------ | ---------------- | ----------------------- | ---------------- | ------------------- | ---------------- | ----------------------- | ---------------- |
| Leyyo, eager controllers     | plain   | 123 MB (121–123)   | 135 MB (134–137) | 191 MB (189–191)        | 203 MB (202–206) | 152 MB (151–153)    | 163 MB (161–163) | 227 MB (222–249)        | 238 MB (234–260) |
| Leyyo, `@Lazy()` controllers | plain   | 92 MB (91–92)      | 111 MB (107–117) | 159 MB (157–160)        | 177 MB (175–184) | 105 MB (105–108)    | 127 MB (123–128) | 178 MB (172–203)        | 196 MB (187–202) |
| Leyyo, units (`lazyEntry`)   | plain   | 93 MB (92–93)      | 110 MB (109–110) | 160 MB (153–161)        | 177 MB (170–179) | 107 MB (106–108)    | 126 MB (124–127) | 179 MB (167–181)        | 198 MB (187–199) |
| NestJS, eager modules        | plain   | 125 MB             | 132 MB (131–137) | 193 MB (189–194)        | 199 MB (194–205) | 155 MB (154–157)    | 162 MB (162–163) | 228 MB (220–231)        | 236 MB (222–237) |
| NestJS, `LazyModuleLoader`   | plain   | 94 MB (94–95)      | 103 MB (103–104) | 162 MB (156–163)        | 171 MB (164–171) | 108 MB              | 121 MB (120–121) | 181 MB (168–182)        | 193 MB (181–195) |
| Leyyo, eager controllers     | bundled | 144 MB (143–145)   | 161 MB (154–163) | 212 MB (205–214)        | 230 MB (216–230) | 158 MB (157–160)    | 169 MB (168–172) | 230 MB (219–234)        | 241 MB (230–245) |
| Leyyo, `@Lazy()` controllers | bundled | 121 MB (121–122)   | 135 MB (135–136) | 189 MB (183–190)        | 203 MB (198–204) | 130 MB (129–130)    | 143 MB (142–147) | 202 MB (191–203)        | 215 MB (208–218) |
| Leyyo, units (`lazyEntry`)   | bundled | 121 MB (121–122)   | 136 MB (135–136) | 189 MB (184–190)        | 204 MB (199–204) | 131 MB (130–132)    | 145 MB (144–146) | 204 MB (193–206)        | 218 MB (206–221) |
| NestJS, eager modules        | bundled | 145 MB (144–146)   | 152 MB (150–153) | 213 MB (209–215)        | 220 MB (215–221) | 153 MB (151–155)    | 164 MB (163–167) | 226 MB (216–229)        | 237 MB (227–239) |
| NestJS, `LazyModuleLoader`   | bundled | 117 MB (117–122)   | 132 MB           | 190 MB (186–191)        | 200 MB (197–201) | 122 MB (122–123)    | 139 MB (138–140) | 200 MB (190–201)        | 213 MB (202–214) |

- **Nothing comes near a limit.** The highest `memory.current` of any point of any minute is 230 MB
  with the limit of 512 MB (45% of it; Leyyo's bundled eager row at 60 s) and 260 MB with 1024 MB
  (25%; Leyyo's plain eager row at 60 s, in the first minute measured); the lowest is 153 and 164
  MB. The highest RSS of an application is 163 MB (32% of 512 MB) and 172 MB, both Leyyo's bundled
  eager row at 60 s; NestJS's highest is 153 and 167 MB, its bundled eager row.
- **`memory.current` is 66 to 78 MB above the application's RSS** by the medians, on both sides and
  in both builds, so the order of the rows is that of the RSS: an eager row holds 23 to 47 MB more
  than a lazy row of its side, and a bundle 14 to 29 MB more than the same lazy row as plain files.
- **Between the frameworks it is a few MB of a limit of 512.** RSS at 60 s, NestJS lower with the
  ranges apart: from a bundle by 9, 3 and 4 MB (512 MB run: 152 against 161 MB eager, 132 against
  135 and 136 MB lazy) and by 5, 4 and 6 MB (1024 MB run), and on the plain lazy rows by 8 and 7 MB
  (103 against 111 and 110 MB) and by 6 and 5 MB (121 against 127 and 126 MB); the plain eager rows
  are equal (135 against 132 MB, 163 against 162 MB). At 1 s as plain files Leyyo is lower by 1 to 3
  MB (ahead in all three comparisons of the 512 MB run and on the eager row of the 1024 MB run,
  equal on its lazy rows); from a bundle the three are equal in the 512 MB run and NestJS is lower
  by 5, 8 and 9 MB in the 1024 MB run (153 against 158 MB, 122 against 130 and 131 MB). The heap
  after a collection is as on the developer machine: at 60 s Leyyo 1.0 to 1.7 MB lower as plain
  files, NestJS 0.2 to 0.8 MB lower on the bundled eager row, Leyyo 0.2 to 0.5 MB lower on the
  bundled lazy rows.
- **Over the minute** the RSS grows by 11 to 22 MB on Leyyo and by 7 to 17 MB on NestJS (medians,
  both runs), as on the developer machine more on Leyyo.

#### What the one-vCPU runs say

The rule is that of "Method": ahead where the ranges of the two rows are apart, equal where they
overlap. Each sentence names the run by its limit; where both runs agree it says so.

- **Who wakes sooner, plain `node dist`: Leyyo's lazy rows, by 122 to 243 ms; the eager rows are
  equal.** `@Lazy()` against `LazyModuleLoader`, ahead in all eight comparisons of the two runs:
  with 512 MB 282 against 525 ms on `/ping` (243 ms, 46%), 293 against 505 ms on rentals (212 ms,
  42%), 342 against 561 ms on billing (219 ms, 39%) and 568 against 781 ms on admin (213 ms, 27%);
  with 1024 MB 252 against 451 ms, 254 against 435 ms, 321 against 492 ms and 499 against 662 ms
  (199, 181, 171 and 163 ms; 44, 42, 35 and 25%). Units against `LazyModuleLoader`, ahead in six of
  eight: 282, 306 and 598 ms against 525, 505 and 781 ms on `/ping`, rentals and admin with 512 MB
  (243, 199 and 183 ms; the last with the ranges 2 ms apart) and 242, 295 and 336 ms against 451,
  435 and 492 ms on `/ping`, rentals and billing with 1024 MB (209, 140 and 156 ms); equal on
  billing with 512 MB (371 against 561 ms; one Leyyo run of 515 ms, the other nineteen below
  NestJS's fastest, 481 ms) and on admin with 1024 MB (540 against 662 ms; 489–652 against 625–884).
  Eager against eager, equal in all eight: Leyyo's medians are 138 to 234 ms (13 to 21%) lower
  (1,039 to 1,080 ms against 1,211 to 1,312 ms with 512 MB, 889 to 916 ms against 1,054 to 1,128 ms
  with 1024 MB), inside ranges 275 to 716 ms wide on Leyyo and 257 to 447 ms wide on NestJS.
- **Who wakes sooner, bundled: nobody by the rule; NestJS's medians are lower in 22 of the 24
  comparisons.** Eager: Leyyo's median is 20 ms lower on `/ping` with 512 MB (456 against 476 ms)
  and the same with 1024 MB (396 ms both); NestJS's are 14 to 39 ms lower on rentals, billing and
  admin with 512 MB (441 to 473 ms against 475 to 487 ms) and 7 to 30 ms with 1024 MB (375 to 406 ms
  against 405 to 413 ms). Lazy: NestJS's medians are lower in all sixteen, by 3 to 33 ms against
  `@Lazy()` and 14 to 50 ms against units with 512 MB (282 to 338 ms against 295 to 371 ms and 306
  to 388 ms) and by 17 to 48 ms and 30 to 56 ms with 1024 MB (236 to 300 ms against 277 to 348 ms
  and 274 to 356 ms). The ranges overlap in all 24.
- **What bundling does to a row on one vCPU.** Both eager rows gain more than half: Leyyo 481 to 593
  ms (54 to 56%), NestJS 658 to 839 ms (62 to 65%), the ranges apart in all sixteen cells. NestJS's
  lazy row gains 170 to 443 ms (39 to 57%) on all four first requests in both runs, the ranges
  apart. Leyyo's lazy rows gain on admin in both runs, the ranges apart (`@Lazy()` 568 → 371 ms and
  499 → 348 ms, units 598 → 388 ms and 540 → 356 ms), and are equal on `/ping`, rentals and billing
  in both (by the medians 9 to 32 ms slower from a bundle on `/ping` and rentals except one cell
  with the same median, 29 to 57 ms faster on billing). So the fastest waking requests of a run are
  Leyyo's lazy rows as plain files on `/ping` (282 and 282 ms with 512 MB, 252 and 242 ms with 1024
  MB) and NestJS's lazy row from a bundle (292 and 236 ms), inside each other's ranges; and from a
  bundle Leyyo's lead on the lazy rows is gone, as on the developer machine.
- **The first minute, plain: Leyyo's lazy rows are ahead in the first seconds, nobody at 60 s.** Time
  answering at 1 s: units is ahead in both runs (413 against 586 ms with 512 MB, 368 against 579 ms
  with 1024 MB; 173 and 211 ms); `@Lazy()` is ahead with 1024 MB (378 against 579 ms; 201 ms) and
  gets no verdict with 512 MB, where its median is 395 against 586 ms and the one minute that woke
  in 600 ms makes the overlap (348–871 against 554–634). At 10 s both lazy rows are ahead with 1024
  MB (598 and 616 against 823 ms; 225 and 207 ms) and equal with 512 MB (668 and 672 against 835
  ms). At 30 s and 60 s they are equal in both runs; at 60 s 1,935 and 1,933 against 2,079 ms with
  512 MB (Leyyo's medians 144 and 146 ms lower) and 1,959 and 1,835 against 1,910 ms with 1024 MB
  (49 ms higher and 75 ms lower). Eager: with 1024 MB Leyyo is ahead at 1 s by the rule (1,030
  against 1,230 ms; 884–1,085 against 1,089–1,247, the ranges 4 ms apart, one run away from equal)
  and equal from 10 s on, with NestJS's median 275 ms (11%) lower at 60 s (2,423 against 2,698 ms;
  the ranges overlap by 24 ms); with 512 MB the eager rows get no verdict at any point (one run far
  out on each side), the medians 1,132 against 1,276 ms at 1 s and 2,693 against 2,570 ms at 60 s.
  An eager row answers its first request after more than a second on both sides, so its 1 s point
  holds that request alone.
- **The first minute, bundled: NestJS is ahead in six of the 24 comparisons of the time answering
  and its median is lower in all 24.** With 512 MB at 1 s in all three (449 against 486 ms eager,
  289 against 326 and 334 ms lazy; 37, 37 and 45 ms, each with the ranges 5 ms or less apart) and at
  30 s against `@Lazy()` (865 against 1,066 ms); with 1024 MB against `@Lazy()` at 1 s (286 against
  327 ms) and at 10 s (475 against 599 ms). At 60 s equal in all six: 1,676 against 1,979 ms eager
  and 1,466 against 1,825 and 1,875 ms lazy with 512 MB (NestJS's medians 303, 359 and 409 ms lower;
  18, 25 and 28%), 1,529 against 2,016 ms and 1,499 against 1,848 and 1,915 ms with 1024 MB (487,
  349 and 416 ms; 32, 23 and 28%), the three comparisons of the 1024 MB run ending at `+0`, `+2` and
  `+1`. The waking request of these minutes: equal on the eager rows in both runs (454 against 432
  ms, 413 against 405 ms) and on the lazy rows with 512 MB (294 and 301 against 253 ms); NestJS
  ahead on both lazy rows with 1024 MB (259 against 278 and 298 ms, the ranges 2 and 4 ms apart).
- **A request after the first: the p50 is equal in all twelve comparisons; NestJS's median is lower
  in ten.** Plain, 512 MB: 2.35 against 2.14 ms eager, 2.27 and 2.43 against 2.45 ms lazy (Leyyo's
  the lower on the lazy rows); 1024 MB: 2.63 against 2.02 ms, 2.65 and 2.33 against 2.11 ms.
  Bundled, 512 MB: 2.40 against 2.00 ms, 2.50 and 2.56 against 1.94 ms; 1024 MB: 2.53 against 1.81
  ms, 2.46 and 2.73 against 1.97 ms. Where NestJS's median is lower it is by 0.21 to 0.76 ms. Summed
  from the results files (median of the five minutes), the 576 to 597 requests after the waking one
  took 1,448, 1,666 and 1,592 ms on Leyyo (eager, `@Lazy()`, units) against 1,294 and 1,575 ms on
  NestJS as plain files with 512 MB and 1,613, 1,694 and 1,576 ms against 1,259 and 1,409 ms with
  1024 MB; from a bundle 1,506, 1,531 and 1,566 ms against 1,244 and 1,221 ms and 1,568, 1,576 and
  1,634 ms against 1,114 and 1,260 ms: 17 to 454 ms more on Leyyo in all twelve. The ranges of these
  sums overlap in eleven; on the plain eager rows with 1024 MB they are apart (1,469–2,034 against
  1,131–1,364 ms).
- **The p99 of the minute: NestJS is ahead in seven of twelve comparisons.** With 512 MB against the
  plain eager row (4.33 against 5.30 ms; the ranges 0.10 ms apart) and against all three rows from
  a bundle (4.12 against 5.62 ms eager; 4.30 against 5.36 and 5.17 ms lazy, the last with the ranges
  0.01 ms apart); with 1024 MB against the plain eager row (4.79 against 6.08 ms) and both bundled
  lazy rows (4.45 against 5.50 and 5.49 ms). Equal: the plain lazy rows in both runs (5.77 and 5.46
  against 4.57 ms with 512 MB; 5.46 and 5.32 against 5.38 ms with 1024 MB) and the bundled eager row
  with 1024 MB (5.56 against 4.45 ms). NestJS's median is lower in eleven of the twelve, by 0.08 to
  1.50 ms.
- **The first call of an area.** On the lazy rows it is the p99 at 1 s, and equal in all eight
  comparisons: plain 89.7 and 81.9 against 87.1 ms with 512 MB and 79.5 and 69.9 against 78.8 ms
  with 1024 MB; bundled 18.9 and 20.0 against 17.3 ms and 19.1 and 19.0 against 14.6 ms. On the
  eager rows the first call of billing took, in the five minutes of a row (the results files), 4.5
  to 17.1 ms on Leyyo against 1.2 to 3.9 ms on NestJS as plain files with 512 MB and 9.6 to 15.2 ms
  against 2.2 to 5.3 ms from a bundle, the ranges apart; with 1024 MB 4.4 to 15.2 ms against 1.1 to
  7.2 ms as plain files (overlapping) and 8.7 to 15.0 ms against 2.2 to 7.7 ms from a bundle (apart).
  The slowest request of the first second of the bundled eager rows: 14.10 ms (9.32–14.86) against
  3.88 ms (2.19–5.24) with 512 MB and 13.55 ms (8.54–14.68) against 5.43 ms (2.35–7.58) with 1024
  MB, the ranges apart in both.
- **Requests answered**: 576 to 598 of the 600 a minute could hold; as on the developer machine the
  rows differ by the length of the waking request.
- **What 1024 MB changes against 512 MB: no time by the rule, and the RSS.** The waking request has a
  lower median in the 1024 MB run in all 40 cells, by 4 to 19%, on both sides alike (Leyyo's plain
  eager row 1,039 → 889 ms on `/ping`, NestJS's 1,243 → 1,054 ms), and in all 40 the ranges of the
  two runs overlap; the time answering at 60 s and the p50 of the later requests are not lower in
  the second run (Leyyo's plain eager row 2,693 → 2,698 ms and 2.35 → 2.63 ms). It is one run per
  limit on a host whose load differed, so the two runs do not show that the limit changes a time.
  The verdicts that differ between the two runs (units on billing and admin as plain files, the
  first seconds of the plain lazy rows, the bundled rows at 1, 10 and 30 s, the p99) each hang on
  one or two single runs and are named above. What does differ in every row is the RSS: with the
  limit of 1024 MB it is 2 to 30 MB higher at every point of every row, by the medians (plain eager 123 → 152 MB on Leyyo and 125
  → 155 MB on NestJS at 1 s; plain lazy 92 → 105 MB and 94 → 108 MB; bundled eager 144 → 158 MB and
  145 → 153 MB), while the heap after a collection is within 1.5 MB. It is the same on both sides;
  the cause was not looked into.
- **Against the developer machine** (16 CPUs, macOS, and Leyyo packages five and four versions
  older, so machine and version are mixed here). As plain files every row wakes 1.7 to 2.8 times
  later on the one vCPU, the eager rows the most (Leyyo 385 to 395 ms there, 889 to 1,080 ms here;
  NestJS 448 to 463 ms and 1,054 to 1,312 ms); from a bundle 1.3 to 2.0 times (Leyyo eager 239 to
  250 ms and 396 to 487 ms; NestJS lazy 178 to 206 ms and 236 to 338 ms). A request after the first
  has a p50 of 1.81 to 2.73 ms here against 1.08 to 1.97 ms there. The rows that change side:
  - The plain waking request of the eager rows: Leyyo ahead in all four there (61 to 69 ms), equal
    in all eight here, with medians 138 to 234 ms lower.
  - The plain waking request of the lazy rows stays Leyyo's, in 14 of 16 comparisons here against 8
    of 8 there, and the distance is larger: 122 to 243 ms (18 to 46%) against 42 to 67 ms (15 to
    33%).
  - The bundled waking request of the eager rows: Leyyo ahead on three first requests there (17 to
    20 ms, the ranges 1 to 5 ms apart), equal in all eight here, NestJS's median the lower in six.
  - What bundling does to Leyyo's lazy rows: slower in five cells there (21 to 47 ms, ranges apart),
    equal in those cells here and a gain on admin.
  - The time answering as plain files: `@Lazy()` ahead at 1 s there; here units ahead at 1 s in
    both runs and both lazy rows at 1 s and 10 s with 1024 MB. From a bundle: equal at every point
    there, NestJS ahead in six of 24 comparisons here; its medians are lower from 10 s on in both
    places, by 260 to 417 ms at 60 s there and by 303 to 487 ms here.
  - The p99 of the minute: NestJS ahead in three of six there, in four and in three of six here;
    against the plain eager row it was equal there and NestJS is ahead here in both runs, against
    the plain `@Lazy()` row NestJS was ahead there and it is equal here.
  - RSS: the values are not the same measure (91 to 172 MB from `/proc` here, 114 to 215 MB from
    `ps` on macOS there). On the plain lazy rows Leyyo was 11 MB lower at 1 s there and is 1 to 3 MB
    lower here, and at 60 s the two were equal there and NestJS is 5 to 8 MB lower here; on the
    bundled eager row NestJS was 18 MB lower at 60 s there and is 9 and 5 MB lower here.
  - Not seen here: the plain waking request of the eager rows falling in two groups in the minute
    part (385 to 507 ms and 784 to 911 ms on Leyyo there); here it is 1,078 to 1,227 ms and 880 to
    1,085 ms in nine of ten minutes on Leyyo and 1,203 to 1,500 ms and 1,089 to 1,247 ms in nine of
    ten on NestJS, near the waking part's medians.

### What the numbers say

Each sentence is a row of the tables of "On the developer machine"; the two runs on one vCPU are
read in their own section, "What the one-vCPU runs say" above. "Lower by" is in the unit of the table; the percentages
are the tables' own, (Nest − Leyyo) / Nest of the medians. "Equal" is the rule of "Method": the
ranges of the two rows overlap; where the medians still differ, the sentence says by how much and on
which side, and where one run makes the overlap, it says that too.

- **The waking request, plain `node dist`: Leyyo is ahead in all twelve comparisons.** Eager against
  eager: 385 to 395 ms against 448 to 463 ms, 61 to 69 ms (13 to 15%) less, the ranges 25 to 37 ms
  apart. `@Lazy()` against `LazyModuleLoader`: `/ping` (134 against 201 ms; 67 ms, 33%), rentals
  (143 against 204 ms; 61 ms, 30%), billing (165 against 225 ms; 60 ms, 27%) and admin (233 against
  286 ms; 53 ms, 19%). Units against `LazyModuleLoader`: `/ping` (145 against 201 ms; 56 ms, 27%),
  rentals (152 against 204 ms; 52 ms, 26%), billing (177 against 225 ms; 48 ms, 21%) and admin (244
  against 286 ms; 42 ms, 15%).
- **The waking request, bundled: Leyyo's eager row is ahead on three first requests and equal on the
  fourth, by 1 to 5 ms either way; the lazy rows are equal in all eight comparisons.** Eager:
  Leyyo's medians are 13 to 20 ms (5 to 7%) lower in all four (239 to 250 ms against 254 to 270 ms);
  the ranges lie 5, 2 and 1 ms apart on `/ping`, rentals and admin and overlap by 1 ms on billing
  (236–252 against 251–273 ms), so it is one difference of one size, and each of the four verdicts
  is one run away from the other. Lazy: NestJS's medians are lower in all eight comparisons, by 3 to
  6 ms against `@Lazy()` (181 to 212 ms against 178 to 206 ms) and by 3 to 10 ms against units (185
  to 215 ms); the ranges overlap in every cell, so neither is ahead.
- **What bundling does to a row.** Leyyo's eager row gains 142 to 153 ms (37 to 39%) and NestJS's
  eager row 193 to 195 ms (42 to 43%), the ranges apart on all four first requests on both sides.
  NestJS's lazy row gains on all four, the ranges apart: 23 ms on `/ping` and on rentals (11% and
  12%), 42 ms on billing (19%) and 80 ms on admin (28%). Leyyo's `@Lazy()` row gets slower on three:
  134 → 181 ms on `/ping`, 143 → 186 ms on rentals and 165 → 186 ms on billing, the ranges apart (on
  billing by 3 ms); it is equal on admin (233 → 212 ms, the ranges overlapping by 3 ms). Units: 145
  → 185 ms on `/ping` and 152 → 191 ms on rentals, the ranges apart; equal on billing (177 → 186 ms)
  and on admin (244 → 215 ms, the ranges overlapping by 2 ms). A bundle is read whole at the start,
  whatever the first request needs ("What each side writes"). So the fastest waking request of the
  run is Leyyo's `@Lazy()` row as plain files (134 ms on `/ping`), and bundling removes Leyyo's lead
  over NestJS on the lazy rows: 19 to 33% plain for `@Lazy()`, NestJS's medians 3 to 6 ms lower when
  bundled.
- **Memory after the waking request** (medians; the command prints no range here). Plain: Leyyo's
  heap is 1.5 to 2.9 MB lower in every cell and it has loaded fewer modules (147 against 866 on
  `/ping` lazy, 1,921 against 2,579 eager); the RSS of the eager rows is 2 to 4 MB lower on Leyyo
  (177 to 183 MB against 181 to 186 MB); the RSS of the lazy rows is within 2 MB of each other on
  `/ping`, rentals and billing, and 7 to 8 MB lower on Leyyo on admin (130 and 131 MB against 138
  MB). Bundled: Leyyo's heap is 0.2 to 1.5 MB lower; the RSS of the eager rows is 6 to 14 MB lower
  on NestJS (171 to 180 MB against 183 to 186 MB); `@Lazy()` is within 1 MB of NestJS's lazy row
  (143 to 151 MB against 142 to 152 MB) and units 4 to 7 MB above it (149 to 156 MB). On both sides
  a lazy row has a higher RSS bundled than plain (`/ping`: Leyyo 107 → 143 MB, NestJS 108 → 142 MB).
- **The first minute, plain: the time answering is equal in eleven of twelve comparisons; `@Lazy()`
  is ahead at 1 s, and at 60 s the lazy medians are within 32 ms of each other.** Lazy: `@Lazy()` is
  ahead at 1 s (252 against 319 ms; 222–265 against 286–497) and units equal there (270 ms,
  254–331). At 10 s: 464 and 452 against 522 ms; at 30 s: 928 and 856 against 938 ms; at 60 s: 1,440
  and 1,424 against 1,456 ms, Leyyo's medians 16 and 32 ms (1% and 2%) lower inside ranges that are
  242 to 505 ms wide (1,368–1,610 and 1,327–1,832 against 1,191–1,628 ms). Eager: 793 against 1,026
  ms at 1 s, 945 against 1,145 ms at 10 s, 1,143 against 1,388 ms at 30 s and 1,756 against 1,792 ms
  at 60 s, equal at every point. All four carry the waking request of these minutes, which fell in
  two groups on both sides (Leyyo 385 and 507 ms, and 784, 848 and 911 ms; NestJS 484 ms, and 999 to
  1,045 ms; see below), so no verdict is drawn from them. The waking request of the lazy rows in
  these minutes: `@Lazy()` ahead (165 against 242 ms; 77 ms, 32%) and units ahead (190 against 242
  ms; 52 ms, 21%; 181–216 against 234–409). Summed from the results file (median of the five runs),
  the 589 to 598 requests after the waking one took 1,096 ms (eager), 1,265 ms (`@Lazy()`) and 1,241
  ms (units) on Leyyo against 804 ms (eager) and 1,214 ms (lazy) on NestJS, 292, 51 and 27 ms more;
  single minutes took 713 to 1,651 ms on Leyyo and 665 to 1,387 ms on NestJS, so these ranges
  overlap too.
- **The first minute, bundled: equal at every point, NestJS's medians lower from 10 s on.** Time
  answering at 1 s: 295 against 303 ms eager (Leyyo's median 8 ms lower), 250 and 246 against 225 ms
  lazy (NestJS's 25 and 21 ms lower). NestJS's medians are lower by 22, 69 and 69 ms at 10 s (417
  against 439 ms eager, 392 against 461 and 461 ms lazy), by 50, 66 and 182 ms at 30 s and by 417,
  294 and 260 ms at 60 s (42%, 27%, 24%): 994 against 1,411 ms eager, 1,103 against 1,397 and 1,363
  ms lazy. The ranges at 60 s: 1,152–1,760, 1,094–1,662 and 742–1,710 ms on Leyyo, 906–1,295 and
  782–1,415 ms on NestJS; they overlap in two or more minutes in each comparison. The waking request
  of these runs: equal in all three (267 against 287 ms eager, Leyyo's median 20 ms lower, the
  ranges 262–282 and 273–297 ms; 213 and 213 against 208 ms lazy). The later requests, summed as
  above: 1,144, 1,189 and 1,150 ms on Leyyo against 702 and 895 ms on NestJS, 442, 294 and 255 ms
  more; single minutes 528 to 1,498 ms against 581 to 1,206 ms.
- **A request after the first: equal in all six comparisons; NestJS's median is lower in four, by
  0.44 to 0.77 ms, and the same in two.** p50 of the later requests over the minute, plain: 1.71
  against 1.27 ms eager, 1.96 and 1.97 against 1.97 ms lazy; bundled: 1.85 against 1.08 ms eager,
  1.88 and 1.86 against 1.33 ms lazy. The ranges overlap in every comparison (plain: 0.82–2.51,
  1.88–2.36 and 1.55–2.78 against 1.03–2.16 and 1.36–2.31 ms; bundled: 1.35–2.64, 1.34–2.63 and
  0.75–2.48 against 0.75–1.71 and 0.75–2.08 ms), and they still overlap in all six when the first
  round, the slowest minute of every row, is left out. It is a route that answers in one to two
  milliseconds, timed by a client on the same machine, and its level follows the round of the run on
  both sides ("On the developer machine"), so the size of the difference is not settled by this run.
  p99 at 60 s: NestJS's median is lower in all six comparisons, by 0.26 to 1.36 ms (2.88 to 3.68 ms
  against 3.90 to 4.78 ms), and NestJS is ahead by the rule in three: against the bundled eager row
  (2.88 against 4.24 ms; 2.72–3.59 against 3.91–4.40) and against `@Lazy()`, plain (3.68 against
  4.47 ms) and bundled (3.64 against 4.39 ms), the last two with the ranges 0.14 and 0.05 ms apart;
  the plain eager comparison is equal by 0.03 ms (3.71–4.91 against 2.75–3.74), and units is equal
  in both builds.
- **The first call of an area.** On the lazy rows it is the p99 at 1 s, and equal: plain 50.3 ms
  (`@Lazy()`) and 53.3 ms (units) against 54.4 ms, the ranges 38.7–89.9 and 39.0–75.4 ms; the first
  call of billing, which loads stripe, took 41 to 95 ms in the ten Leyyo minutes and 41 to 78 ms in
  the five of NestJS (the results file). Bundled: 16.5 and 17.8 ms against 12.3 ms, the ranges
  6.6–22.1 and 5.2–14.2 ms. On the eager rows nothing is left to load; there the first call of
  billing took 3.5 to 13.5 ms on Leyyo (median 6.8 ms) against 0.9 to 2.7 ms on NestJS (median 1.8
  ms) plain, the ranges apart, and 3.3 to 11.1 ms (5.2 ms) against 0.9 to 3.5 ms (2.3 ms) bundled,
  the ranges overlapping by a quarter of a millisecond (the results file); the slowest request of
  the first second, the p99 at 1 s of the bundled eager rows, is 6.73 ms (5.04–10.81) against 2.54
  ms (1.61–3.99), the ranges apart.
- **Memory over the minute.** Heap at 60 s (two runs): plain 1.5 to 2.1 MB lower on Leyyo (45.8
  against 47.9 MB eager, 22.4 and 23.0 against 24.5 MB lazy); bundled 0.3 MB lower on NestJS eager
  (32.4 against 32.7 MB) and 0.4 to 0.5 MB lower on Leyyo lazy. RSS, plain: at 1 s equal eager (179
  against 182 MB) and 11 MB lower on Leyyo on both lazy rows (114 against 125 MB, the ranges apart);
  at 60 s equal in all three: eager 209 against 198 MB, NestJS's median 11 MB lower and the ranges
  (204–215 against 197–209 MB) overlapping by one NestJS minute of 209 MB, its other four at 197 to
  200 MB; lazy 141 and 138 against 143 MB. RSS, bundled: at 1 s 9 MB lower on NestJS eager (176
  against 185 MB) and 4 MB lower on NestJS against units (146 against 150 MB), the ranges apart, and
  equal against `@Lazy()` (146 against 149 MB, the range ending at +0); at 60 s 18 MB lower on
  NestJS eager (189 against 207 MB; 171–190 against 201–212) and equal lazy (168 against 167 and 167
  MB). By the medians the RSS grows over the minute on every row, by 17 to 30 MB on Leyyo and by 13
  to 22 MB on NestJS; the largest value in the tables is 215 MB. In one single minute the RSS fell:
  NestJS's bundled eager row, 178 MB at 30 s and 171 MB at 60 s, the low end of its range and its
  row's fastest minute by the p50 (0.75 ms). The cause was not looked into.
- **The plain waking request of both eager rows is slower in the minute part than in the waking
  part.** Rentals as the first request, waking part → minute part (medians): NestJS eager 454 →
  1,026 ms, one minute of 484 ms and four of 999 to 1,045 ms; Leyyo eager 385 → 784 ms, two minutes
  of 385 and 507 ms and three of 784 to 911 ms. The lazy rows are 22 to 38 ms slower there
  (`@Lazy()` 143 → 165 ms, units 152 → 190 ms, `LazyModuleLoader` 204 → 242 ms), and bundled every
  row is 22 to 27 ms slower (243 → 267, 186 → 213, 191 → 213, 260 → 287, 181 → 208 ms). In the
  waking part the same build starts again within seconds; in the minute part about every ten
  minutes. The cause was not looked into, so the eager row of "the waking request (rentals)" and of
  the time answering up to 30 s in the plain half of the last table (`+24%`, `+23%`, `+17%`, `+18%`,
  all "equal") is not a reading of the two frameworks.
- **Requests answered**: 590 to 599 of the 600 a minute could hold; the difference between the rows
  is the length of the waking request, after which the traffic starts.
- **Against the run before** (`@leyyo/core` 2.0.175, `@leyyo/server` 2.0.86, a load average of 6 to
  4.5; the NestJS rows ran on the same packages both times, so what they moved by is what a second
  run moves by on this machine). Between the two runs, as Leyyo's developer reports, `@leyyo/server`
  2.0.87 stopped reading a request without a body through the async iterator, to lower the fixed
  cost of a request and with it the p50 of the requests after the first, and `@leyyo/core` 2.0.178
  to 2.0.180 write a handler's body through a plan compiled per DTO class. What the two runs show:
  no time of any row, on either side, moved outside the overlap of its two ranges: not the waking
  request, not the time answering, the p50 or the p99 at any point. The p50 of a request after the
  first moved by −0.34 to +0.09 ms on Leyyo's six rows (eager 2.03 → 1.71 ms plain and 2.00 → 1.85
  ms bundled, units plain 2.31 → 1.97 ms; `@Lazy()` 1.90 → 1.96 and 1.84 → 1.88 ms, units bundled
  1.77 → 1.86 ms) and by −0.31 to +0.55 ms on NestJS's four (1.38 → 1.27, 1.42 → 1.97, 1.39 → 1.08
  and 1.43 → 1.33 ms). NestJS's median was lower in all six comparisons then, by 0.34 to 0.89 ms,
  and is lower in four and the same in two now; the two that closed are the plain lazy ones, where
  NestJS's own row rose by 0.55 ms. The time answering at 60 s as plain files: NestJS's lazy median
  was 206 and 434 ms lower then, and Leyyo's are 16 and 32 ms lower now, with NestJS's row at 1,195
  → 1,456 ms, `@Lazy()` at 1,401 → 1,440 ms and units at 1,629 → 1,424 ms; from a bundle NestJS's
  medians were 246 to 312 ms lower at 60 s then and are 260 to 417 ms lower now. So the rows of the
  later requests moved as much on the unchanged side as on the changed one, and these two runs do
  not show the change. The waking request is lower in every cell on both sides, by 3 to 36 ms on
  Leyyo and by 10 to 53 ms on NestJS, and the far-out single runs of the run before (322 to 1,134 ms
  in seven cells) did not come back: that, not a difference in the medians' distance (67 to 87 ms
  eager then, 61 to 69 ms now), is why the plain waking request reads "ahead" in twelve comparisons
  where it read so in six, and why the bundled eager rows read "ahead" in three where all four were
  equal. The other verdicts that changed follow single minutes: the p50 against the plain eager row
  (NestJS ahead then, equal now), the p99 (equal in all six then, NestJS ahead in three now), the
  RSS of the plain eager rows at 60 s (NestJS ahead then, equal now) and the plain waking request of
  Leyyo's eager row in the minute part (one slow minute of five then, three now). Memory did not
  move: the heaps are within 0.2 MB and the RSS medians within 5 MB of the run before.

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
- **Equal, timed:** the waking request from a bundle on the lazy rows, in all eight comparisons
  (NestJS's medians 3 to 10 ms lower), and of the eager rows on billing (Leyyo's median 13 ms lower,
  the ranges overlapping by 1 ms); the time answering at 1, 10, 30 and 60 s, plain and bundled, in
  23 of 24 comparisons; the p50 of a request after the first in all six; the p99 at 60 s in three of
  six; the first call of an area on the lazy rows; the RSS at 60 s in five of six, and at 1 s on the
  plain eager rows and against the bundled `@Lazy()` row.
- **NestJS ahead: the p99 of the minute, in three of six comparisons**: against the bundled eager
  row (2.88 against 4.24 ms; 2.72–3.59 against 3.91–4.40) and against `@Lazy()`, plain (3.68 against
  4.47 ms) and bundled (3.64 against 4.39 ms), the last two with the ranges 0.14 and 0.05 ms apart.
  Its median is lower in all six, by 0.26 to 1.36 ms.
- **NestJS ahead: the first call of an area on the eager row.** As plain files the first call of
  billing took 0.9 to 2.7 ms (median 1.8 ms) against 3.5 to 13.5 ms (median 6.8 ms), the ranges
  apart; from a bundle 0.9 to 3.5 ms (2.3 ms) against 3.3 to 11.1 ms (5.2 ms), the ranges
  overlapping by a quarter of a millisecond, and the slowest request of the first second 2.54
  against 6.73 ms, the ranges apart.
- **NestJS ahead: the RSS of the eager row from a bundle.** 9 MB at 1 s (176 against 185 MB) and 18
  MB at 60 s (189 against 207 MB), the ranges apart, and 6 to 14 MB after the waking request
  (medians); against units from a bundle 4 MB at 1 s (146 against 150 MB, ranges apart). As plain
  files Leyyo's eager row is 2 to 4 MB lower after the waking request and the two are equal at 60 s,
  NestJS's median 11 MB lower (198 against 209 MB).
- **NestJS ahead: what bundling does to a lazy row.** Leyyo's `@Lazy()` row wakes 47, 43 and 21 ms
  later from a bundle on `/ping`, rentals and billing, and units 40 and 39 ms later on `/ping` and
  rentals (ranges apart in all five); NestJS's lazy row gains 23 to 80 ms on all four first requests
  (ranges apart).
- **NestJS's medians lower, inside overlapping ranges:** the time answering from a bundle from 10 s
  on (22 to 69 ms at 10 s; 260 to 417 ms, 24 to 42%, at 60 s); the p50 of a request after the first
  in four of six comparisons (0.44 to 0.77 ms: against the eager row in both builds and against both
  lazy rows from a bundle; the same median, 1.96 and 1.97 against 1.97 ms, on the plain lazy rows);
  the waking request of the lazy rows from a bundle (3 to 10 ms).
- **Leyyo ahead, timed:** the waking request as plain `node dist` in all twelve comparisons (61 to
  69 ms eager, 53 to 67 ms `@Lazy()`, 42 to 56 ms units); the waking request of the eager row from a
  bundle on `/ping`, rentals and admin (17 to 20 ms, the ranges 1 to 5 ms apart); the waking request
  of the minute part on both plain lazy rows (165 and 190 against 242 ms); the time answering at 1 s
  on the plain `@Lazy()` row (252 against 319 ms); the heap as plain files (1.5 to 2.9 MB); the RSS
  of the plain lazy rows at 1 s (11 MB).

- **On one vCPU (2026-12-11, `@leyyo/core` 2.0.184 and `@leyyo/server` 2.0.92; one run with 512 MB
  and one with 1024 MB; "What the one-vCPU runs say"). Equal:** the waking request of the eager rows
  as plain files in all eight comparisons (Leyyo's medians 138 to 234 ms, 13 to 21%, lower; ahead on
  the developer machine) and from a bundle in all eight (NestJS's median lower in six, by 7 to 39
  ms; Leyyo's in one, by 20 ms); the waking request of the lazy rows from a bundle in all sixteen
  (NestJS's medians 3 to 56 ms lower); the time answering at 60 s in the ten comparisons that get a
  verdict, plain and bundled; the p50 of a request after the first in all twelve; the first call of
  an area on the lazy rows in all eight; the RSS of the plain eager rows at 60 s.
- **NestJS ahead on one vCPU: the first seconds from a bundle.** Time answering at 1 s in all three
  comparisons with 512 MB (449 against 486 ms eager; 289 against 326 and 334 ms lazy, the ranges 5
  ms or less apart) and against `@Lazy()` with 1024 MB (286 against 327 ms), at 10 s against
  `@Lazy()` with 1024 MB (475 against 599 ms) and at 30 s with 512 MB (865 against 1,066 ms); the
  waking request of the minute part on both lazy rows with 1024 MB (259 against 278 and 298 ms). Its
  medians are lower in all 24 comparisons of the bundled time answering, at 60 s by 303 to 487 ms
  (18 to 32%), equal by the rule there.
- **NestJS ahead on one vCPU: the p99 of the minute in seven of twelve comparisons**: against the
  plain eager row in both runs (4.33 against 5.30 ms, 4.79 against 6.08 ms), against all three
  bundled rows with 512 MB (4.12 against 5.62 ms; 4.30 against 5.36 and 5.17 ms) and against both
  bundled lazy rows with 1024 MB (4.45 against 5.50 and 5.49 ms). Its median is lower in eleven of
  twelve, by 0.08 to 1.50 ms.
- **NestJS ahead on one vCPU: the first call of an area on the eager row**: billing 1.2 to 3.9 ms
  against 4.5 to 17.1 ms as plain files and 2.2 to 5.3 ms against 9.6 to 15.2 ms from a bundle with
  512 MB, 2.2 to 7.7 ms against 8.7 to 15.0 ms from a bundle with 1024 MB, the ranges apart
  (overlapping as plain files with 1024 MB).
- **NestJS ahead on one vCPU: RSS at 60 s** on the plain lazy rows (103 against 111 and 110 MB; 121
  against 127 and 126 MB) and on all three bundled rows (9, 3 and 4 MB lower with 512 MB; 5, 4 and
  6 MB with 1024 MB), and at 1 s from a bundle with 1024 MB (5, 8 and 9 MB). Against a limit of 512
  MB these are under 2% of it; the highest RSS of any row is 163 MB on Leyyo and 153 MB on NestJS
  with that limit.
- **NestJS ahead on one vCPU: what bundling gives a lazy row**: 170 to 443 ms (39 to 57%) on all
  four first requests in both runs; Leyyo's lazy rows gain only on admin (151 to 210 ms) and are
  equal on the other three.
- **NestJS's medians lower on one vCPU, inside overlapping ranges:** the 576 to 597 requests after
  the waking one, by 17 to 454 ms a minute in all twelve comparisons (ranges apart on the plain
  eager rows with 1024 MB); the p50 in ten of twelve (0.21 to 0.76 ms).
- **Leyyo ahead on one vCPU:** the waking request of the lazy rows as plain files, `@Lazy()` in all
  eight comparisons (163 to 243 ms, 25 to 46%) and units in six of eight (140 to 243 ms); the time
  answering at 1 s as plain files on units in both runs (173 and 211 ms) and on `@Lazy()` with 1024
  MB (201 ms), and at 10 s on both lazy rows with 1024 MB (225 and 207 ms); the eager row at 1 s
  with 1024 MB (1,030 against 1,230 ms, the ranges 4 ms apart); the heap as plain files (1.0 to 1.7
  MB at 60 s); the RSS at 1 s as plain files (1 to 3 MB; all three comparisons with 512 MB, the
  eager row with 1024 MB).

## Findings against Leyyo

From the run of 2026-12-11 on `@leyyo/core` 2.0.180 and `@leyyo/server` 2.0.87 (one run, a load
average of 6.5 to 5.2; "What the numbers say" has the rows, and its last point the run before). None
of the findings was looked into: the command measures from outside and does not say where the time
or the memory goes.

1. **A request after the first takes longer than on NestJS by the medians in four of six
   comparisons, and as long in two.** p50 1.71 to 1.97 ms against 1.08 to 1.97 ms: 0.44 to 0.77 ms
   more against the eager row in both builds and on the lazy rows from a bundle, the same median on
   the plain lazy rows; the ranges overlap in all six. The 589 to 598 later requests of a minute
   take, by the medians, 27 to 292 ms more plain and 255 to 442 ms more bundled, with ranges that
   overlap. The p99 of the minute is higher on Leyyo in all six, by 0.26 to 1.36 ms, with the ranges
   apart in three. The level of both sides follows the round of the run by more than the difference
   (the first of the five rounds is the slowest minute of all ten rows), so the direction is a
   reading of this run and the size is not.
2. **From a bundle, Leyyo's median is behind in time answering from 10 s on**: by 22 to 69 ms at 10
   s and by 260 to 417 ms (24 to 42%) at 60 s, equal by the rule at every point. It follows finding 1.
3. **As plain files, the lead of the waking request is not to be seen at 60 s.** `@Lazy()` is ahead
   at 1 s (252 against 319 ms); at 60 s its median is 16 ms and that of units 32 ms lower than
   NestJS's, and that of the eager row 36 ms, inside ranges 242 to 505 ms wide; all three are equal
   by the rule.
4. **Bundling makes Leyyo's lazy rows wake later on a light first request**: `@Lazy()` 134 → 181 ms
   on `/ping`, 143 → 186 ms on rentals and 165 → 186 ms on billing; units 145 → 185 ms and 152 → 191
   ms; the ranges apart in all five. NestJS's lazy row gains 23 to 80 ms from its bundle, and from a
   bundle its medians are 3 to 10 ms lower than those of Leyyo's lazy rows (equal by the rule).
5. **RSS.** After the waking request from a bundle NestJS's eager row is 6 to 14 MB lower and its
   lazy row 4 to 7 MB lower than units; `@Lazy()` is within 1 MB of it. Over the minute from a
   bundle NestJS's eager row is 9 MB lower at 1 s and 18 MB at 60 s, and its lazy row 4 MB lower
   than units at 1 s, the ranges apart; the lazy rows are equal at 60 s. As plain files Leyyo's
   eager row is 2 to 4 MB lower than NestJS's after the waking request and 11 MB higher at 60 s by
   the medians (209 against 198 MB), equal by one NestJS minute. Over the minute Leyyo's RSS grows
   by 17 to 30 MB, NestJS's by 13 to 22 MB (medians); the heap after a collection grows by 1.2 to
   1.6 MB on Leyyo and by 0.7 to 1.0 MB on NestJS, so most of that growth is outside the collected
   heap.
6. **The first call of an area on the eager row**: 3.5 to 13.5 ms (median 6.8 ms) for the first call
   of billing as plain files against 0.9 to 2.7 ms (median 1.8 ms) on NestJS's eager row, the ranges
   apart, and 3.3 to 11.1 ms (5.2 ms) against 0.9 to 3.5 ms (2.3 ms) from a bundle, the ranges
   overlapping by a quarter of a millisecond, with every module loaded at the start.
7. **A bundle without `keepNames`** answers every area of the lazy rows with 500 and a message that
   does not name the cause (nvl-t865, "What the suite asserts"); not timed, listed here so the list
   is whole.

On one vCPU (the two runs of 2026-12-11 on `@leyyo/core` 2.0.184 and `@leyyo/server` 2.0.92, one
per limit; "What the one-vCPU runs say"), the same findings read:

- **Finding 1 holds in direction.** The p50 of a request after the first is higher on Leyyo by the
  medians in ten of twelve comparisons (0.21 to 0.76 ms; equal by the rule in all twelve), the later
  requests of a minute take 17 to 454 ms more in all twelve (the ranges apart once: the plain eager
  rows with 1024 MB, 1,469–2,034 against 1,131–1,364 ms), and the p99 is higher with the ranges
  apart in seven of twelve.
- **Finding 2 is stronger there.** From a bundle NestJS is ahead by the rule in six of 24
  comparisons of the time answering (four of them at 1 s) and its median is lower in all 24; at 60 s
  Leyyo's bundled rows have answered for 303 to 487 ms (18 to 32%) longer, equal by the rule.
- **Finding 3 holds.** As plain files Leyyo's lazy rows are ahead at 1 s (and at 10 s with 1024 MB)
  and equal at 30 s and 60 s; the eager row's median is 123 and 275 ms higher than NestJS's at 60 s.
- **Finding 4 is not seen as a loss there**: from a bundle Leyyo's lazy rows wake equal on `/ping`,
  rentals and billing and 151 to 210 ms sooner on admin. What stays: NestJS's lazy row gains 170 to
  443 ms from its bundle, and from a bundle its medians are 3 to 56 ms lower than those of Leyyo's
  lazy rows (equal by the rule), where Leyyo's are 122 to 243 ms lower as plain files.
- **Finding 5 holds in direction, in megabytes that are small against the limit**: at 60 s NestJS's
  RSS is lower by 3 to 9 MB from a bundle and by 5 to 8 MB on the plain lazy rows, the ranges apart;
  the RSS grows by 11 to 22 MB over the minute on Leyyo and by 7 to 17 MB on NestJS. No row passes
  163 MB with the limit of 512 MB.
- **Finding 6 holds**: the first call of billing on the eager row takes 4.4 to 17.1 ms against 1.1 to
  7.7 ms on NestJS's, the ranges apart in three of the four cells.
- **The eager row as plain files**, ahead in the waking request on the developer machine, is equal
  on one vCPU: its median is 138 to 234 ms lower in all eight comparisons, inside ranges 275 to 716
  ms wide.

## Not measured

- **A real function platform**: AWS Lambda's init and SnapStart, Cloud Run, Azure Functions; the
  Lambda runtime emulator of leyyo's container catalog was not started.
- **A function-shaped machine other than the one container**: one vCPU as Docker's `--cpus=1` on
  the developer machine, once per memory limit, on a host that was not idle; no second run per
  limit, no amd64, no half or quarter vCPU, no memory limit below 512 MB, and the same Leyyo
  versions were not measured on the host (the host's tables are on `@leyyo/core` 2.0.180).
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
