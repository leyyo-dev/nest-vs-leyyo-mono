# The first minute, as a serverless function lives it

A process on a function platform is started by a request, answers for a while and is thrown
away; what counts is its first minute, not its week. This topic takes the twenty-area application
of `workspaces/lazy-curve` (nvl-68) and measures that minute: the request that wakes the process,
then the first 60 seconds of the traffic to the areas that are called every minute. Each row runs
as plain `node dist` and bundled into one file with esbuild. It was measured on the developer
machine (2026-12-11); the command can also run on a function-shaped machine (one vCPU, 512 MB and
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
NVL_FIRST_MINUTE_FULL=1 npm test -w @leyyo/nest-vs-leyyo-first-minute   # and nvl-t869, about 2
minutes
node workspaces/first-minute/commands/measure.cjs                # the real run: builds, then measures
node workspaces/first-minute/commands/measure.cjs --quick        # about 2 minutes, proves the command; its numbers mean nothing
node workspaces/first-minute/commands/measure.cjs --no-build --only wake --rows leyyo-lazy,nest-lazy --builds bundled
```

The real run starts about 1,000 processes for the waking request (40 cells, 20 runs for the time
and 5 for the memory) and lives 70 real minutes (10 cells, 5 for the times and 2 for the memory):
the four runs of 2026-12-10 and 2026-12-11 took 4,485 to 4,559 s, 75 to 76 minutes each, after
the build. `--minute-runs 3 --minute-memory-runs 1` should bring it to about 45 (not run that way). Nothing else should run on the machine beside it:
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

Not run. The command of "On a function-shaped machine" was written and read, not executed (no
container was started in this work). There is no number for a limited machine on this page, and
the tables above say nothing about one vCPU: there the measuring command shares the processor with
the application, and 512 MB is a real limit where the developer machine had none.

### What the numbers say

Each sentence is a row of the tables above. "Lower by" is in the unit of the table; the percentages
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
