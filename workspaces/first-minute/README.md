# The first minute, as a serverless function lives it

A process on a function platform is started by a request, answers for a while and is thrown
away; what counts is its first minute, not its week. This topic takes the twenty-area application
of `workspaces/lazy-curve` (nvl-68) and measures that minute: the request that wakes the process,
then the first 60 seconds of the traffic to the areas that are called every minute. Each row runs
as plain `node dist` and bundled into one file with esbuild. It was measured on the developer
machine (2026-12-12, 16 CPUs, `@leyyo/core` 2.0.216) and on a function-shaped machine (a Linux
container of one vCPU, once with 512 MB and once with 1024 MB; 2026-12-11, `@leyyo/core` 2.0.184). Todo nvl-75 of leyyo/common-mono; it
extends the curve of nvl-68 and the cold start of nvl-14 (`workspaces/cold-start`).

The suite was last run on 2026-12-04 with Node.js 24.22.1, `@leyyo/core` 2.0.167, `@leyyo/server` 2.0.77,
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

| Row                          | Where                          | How the areas load                                                                                                      |
| ---------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Leyyo, eager controllers     | `leyyo/`, `dist/eager-main.js` | the twenty controllers are imported at start, each injecting its service; under `/eager/...`                            |
| Leyyo, `@Lazy()` controllers | `leyyo/`, `dist/main.js`       | mounted from `src/leyyo/gen/lazy.ts` (`leyyo extract`); a controller, its service and package load on the first request |
| Leyyo, units (`lazyEntry`)   | `leyyo/`, `dist/units-main.js` | the controllers are imported at start; each service is a unit, taken through `lazyEntry`; under `/units/...`            |
| NestJS, eager modules        | `nest/`, `dist/eager-main.js`  | one module per area, imported by the application module                                                                 |
| NestJS, `LazyModuleLoader`   | `nest/`, `dist/lazy-main.js`   | the controllers sit in the application module and load their area's module with `LazyModuleLoader`                      |

Each row in two builds: **plain** (`node dist/<entry>.js`, the output of `tsc`, ES modules) and
**bundled** (`node dist-bundle/<entry>.mjs`, one file made by `commands/bundle.cjs` of the side);
the same script also writes a **split** build (`node dist-split/<entry>.mjs`, esbuild's
`splitting`: a small file per entry and chunks loaded on their first import), measured in "Split
into chunks" below.
NestJS runs on Express, its documented default. Both sides run with `NODE_ENV=production` and
log at the level each has by default there: Leyyo `info` as JSON lines, NestJS every level of its
console logger; the output is discarded by the measuring command.

## Run it

```sh
npm test -w @leyyo/vs-nest-first-minute                    # nvl-t855 to nvl-t868, about 20 s
NVL_FIRST_MINUTE_FULL=1 npm test -w @leyyo/vs-nest-first-minute   # and nvl-t869, about 2
minutes
node workspaces/first-minute/commands/measure.cjs                # the real run: builds, then measures
node workspaces/first-minute/commands/measure.cjs --quick        # about 2 minutes, proves the command; its numbers mean nothing
node workspaces/first-minute/commands/measure.cjs --no-build --only wake --rows leyyo-lazy,nest-lazy --builds bundled
```

The real run starts about 1,000 processes for the waking request (40 cells, 20 runs for the time
and 5 for the memory) and lives 70 real minutes (10 cells, 5 for the times and 2 for the memory):
the runs on the developer machine took 4,443 to 4,559 s, 74 to 76 minutes each, after the
build (4,443 s on 2026-12-12); the two runs in the container of one vCPU took 4,782 and 4,715 s. `--minute-runs 3 --minute-memory-runs 1` should bring it to about 45 (not run that way). Nothing else should run on the machine beside it:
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
npm run build -w @leyyo/vs-nest-first-minute-leyyo -w @leyyo/vs-nest-first-minute-nest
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

| Fact                                                                                                                                           | Leyyo                                                                                                                                                                                                | NestJS                                                                       | Test               |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------ |
| A fresh process answers rentals, billing or admin as its first request with 200, plain                                                         | all three rows                                                                                                                                                                                       | both rows                                                                    | nvl-t855           |
| The same from the one-file bundle                                                                                                              | all three rows                                                                                                                                                                                       | both rows                                                                    | nvl-t856           |
| After the waking request a lazy row holds the package of that area and no other of the twenty; an eager row all twenty                         | `@Lazy()` and units: 1; eager: 20                                                                                                                                                                    | `LazyModuleLoader`: 1; eager: 20                                             | nvl-t857           |
| Log lines written up to the first answer (`/ping`), at the defaults of production                                                              | 4 on every row                                                                                                                                                                                       | 45 lazy, 65 eager (a line per module and per route)                          | nvl-t858           |
| After the minute's traffic (300 requests) a lazy row holds luxon, nanoid and stripe, and no module is loaded after the first call of each area | `@Lazy()` and units                                                                                                                                                                                  | `LazyModuleLoader`                                                           | nvl-t859           |
| An eager row loads no module after its waking request                                                                                          | eager                                                                                                                                                                                                | eager                                                                        | nvl-t860           |
| The heap after 300 requests stays under 1.5 times the heap after the first six                                                                 | all three rows                                                                                                                                                                                       | both rows                                                                    | nvl-t861           |
| The RSS after the waking request and 300 requests stays under 512 MB, plain and bundled (read by `ps` on the machine of the run)               | all three rows                                                                                                                                                                                       | both rows                                                                    | nvl-t862           |
| A bundle is one file: after rentals and admin the process has loaded no file of `node_modules`                                                 | all three rows                                                                                                                                                                                       | both rows                                                                    | nvl-t863           |
| Without the data files of pdfkit beside the bundle                                                                                             | lazy rows: `/reports` 500, the rest 200; eager: no start                                                                                                                                             | the same                                                                     | nvl-t864           |
| Without the `assets` folder of `leyyo-build assets` beside the bundle (since `@leyyo/core` 2.0.29x)                                            | no start in production: `leyyo.core.di.records.missing`                                                                                                                                              | has no such folder                                                           | nvl-t1112          |
| A bundle made without `keepNames`                                                                                                              | `leyyo-build assets` refuses it, naming the renamed classes and `keepNames` (`@leyyo/build` 2.0.76); started anyway: `@Lazy()` and units `/ping` 200, every area 500; eager works under renamed FQNs | works; its log names the classes as esbuild renamed them (`PingController2`) | nvl-t865, nvl-t866 |
| A bundle made without a list of `external` packages                                                                                            | builds (the list is empty)                                                                                                                                                                           | does not build: 9 errors, `Could not resolve "mqtt"` the first               | nvl-t867           |
| A bundle made without the `createRequire` banner                                                                                               | `leyyo-build assets` refuses it, naming the banner (since `@leyyo/build` 2.0.75); run anyway: answers rentals, admin 500                                                                             | stops at its start                                                           | nvl-t868           |

The messages:

- **Leyyo without `keepNames`** (nvl-t865). The process starts, logs nothing unusual and answers
  `/ping`; the first request to any area is answered with 500
  `{"name":"leyyo.core.InternalError","message":"Internal error",...}` and the log says
  `leyyo.core.unit.entry-missing`: "Unit velo.shop.RentalsController.lazy lists
  velo.shop.RentalsController, but its module defines no target with that FQN; give the target
  its FQN at definition (e.g. @Fqn)" (on the units row: "Unit velo.shop.RentalsUnit lists
  velo.shop.RentalsService, ..."). The class has its `@Fqn`; `tsc` emits a decorated class as an
  inner `var RentalsController = class {`, esbuild renames that variable to `RentalsController2`
  and the class takes its name from it, and `@Fqn(FQN)` takes the name of the class. Since
  `@leyyo/core` 2.0.304 the message says so: "... but its module defines
  velo.shop.RentalsController2: a bundler renamed the class (esbuild without keepNames), and its
  FQN took the new name", with `keepNames: true` as its fix (nvl-1055); up to 2.0.303 it named
  neither the bundler nor `keepNames`. Since `@leyyo/build` 2.0.76 the `leyyo-build assets` step that the README of `@leyyo/build` gives every bundle fails first: "assets not copied: the bundle in .run-renamed renamed 23 classes of the application (AdminController, ...)", with `keepNames: true` as the fix; it reads the classes from `types.json` and looks for their names in the bundle. It refuses the eager bundle too, which answers but under FQNs esbuild renamed (`--allow-renamed-classes "<reason>"` lets it through). The READMEs of `@leyyo/core` and of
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
  points the wrong way. On Leyyo, since `@leyyo/build` 2.0.75, the `leyyo-build assets` step
  that the README of `@leyyo/build` gives every bundle fails before anything starts: `assets not
copied: main.mjs of .run-bannerless calls require of CommonJS packages with no require of its
own`, with the banner as the fix (`--allow-dynamic-require "<reason>"` for a bundle whose only
  such `require` is optional). A bundle started without that step starts, answers rentals and
  answers the first request to admin with 500, `leyyo.http.lazy-load-failed`, caused by
  `Dynamic require of "..." is not supported`.

## What each side writes

The application, counted in `../lazy-curve` (files and lines without blanks and comments; the
entry, `ping`, the area controllers, modules or unit list, and the twenty services, which are the
same on both sides):

| Row                          | Files | Lines | Generated                                                      |
| ---------------------------- | ----- | ----- | -------------------------------------------------------------- |
| Leyyo, eager controllers     | 43    | 659   |                                                                |
| Leyyo, `@Lazy()` controllers | 43    | 660   | `src/leyyo/gen/lazy.ts`, 272 lines, written by `leyyo extract` |
| Leyyo, units (`lazyEntry`)   | 44    | 722   |                                                                |
| NestJS, eager modules        | 43    | 514   |                                                                |
| NestJS, `LazyModuleLoader`   | 63    | 614   |                                                                |

To be bundled, each side writes one script and nothing in the application:

| Side   | File                        | Lines | What it holds beyond `bundle`, `platform: 'node'`, `format: 'esm'`                                   |
| ------ | --------------------------- | ----- | ---------------------------------------------------------------------------------------------------- |
| Leyyo  | `leyyo/commands/bundle.cjs` | 31    | `keepNames: true`; the `createRequire` banner; the data files of pdfkit copied; `leyyo-build assets` |
| NestJS | `nest/commands/bundle.cjs`  | 36    | `external`: eight optional packages of NestJS; the `createRequire` banner; the data files of pdfkit  |

Since `@leyyo/core` 2.0.29x a Leyyo bundle carries one folder more beside it: `assets/`, written by
`leyyo-build assets` ("Next to a bundle" in the README of `@leyyo/build`), with the records of
`leyyo extract` (`assets/leyyo/types.json`) and the texts of the packages. The core reads the records
beside its entry and, in production, does not start without them (`leyyo.core.di.records.missing`,
nvl-t1112): it wants the cycles of `inject()` and the missing types found at the start, not at the
first call. Before, a Leyyo bundle started from the one file and the data files of pdfkit, as the
NestJS one does; so a function package of Leyyo now has one step more, five lines of the script
(31 against 26). The records are those of `../lazy-curve/leyyo`, whose sources this topic builds:
the build runs `leyyo extract` there and copies its `src/assets` into `dist/assets`.

The split build adds 19 lines on the Leyyo side (50 in all) and 20 on the NestJS side (56): the
same options with `splitting`, `outdir` and `chunkNames: '[name]-[hash]'`, which keeps the chunks
beside the entries, where pdfkit looks for its data files. NestJS needs one option more:
`inject` of `reflect-metadata`. Split, its decorators run in a chunk before the entry has loaded
`reflect-metadata`, and the start fails with `Reflect.getOwnMetadata is not a function`; injected,
every chunk imports it first.

The banner and the data files are the same lines on both sides and belong to the packages
(Express, exceljs, pdfkit), not to a framework. The bundles of the versions of 2026-12-12: Leyyo 9.4 MB
(eager), 10.3 MB (`@Lazy()`, with the jobs and the isolated controllers of its generated
records) and 9.9 MB (units); NestJS 10.9 MB (eager) and 11.4 MB (lazy, with
`@nestjs/microservices` and `@nestjs/websockets`, which `@nestjs/core` requires when they are
installed). No code splitting: the areas of a lazy row are in the one file, wrapped by esbuild so
that they run on their first import, but read at the start.

## Results

The tables below are printed by `commands/measure.cjs`; the suite does not assert them.

### On the developer machine

Measured on 2026-12-12 with `node workspaces/first-minute/commands/measure.cjs`, the whole command
in one run of 4,443 s (74 minutes), from 12:41 to 13:55 local time, on power. It ran alone: the
second of four commands of this repository run one after another, nothing else built, tested or
measured beside it. The versions are in the first line below and in the results file
(`@leyyo/core` 2.0.216, `@leyyo/server` 2.0.105, `@leyyo/server-node` 2.0.27; the NestJS packages
as before). The run of 2026-12-10 (`@leyyo/core` 2.0.180, `@leyyo/server` 2.0.87, a load average of
6.5 to 5.2 from other programs) stays in `results/first-minute-2026-12-10.json` and is named once,
in the last point of "What the numbers say".

The conditions, as they were: the load average was 1.14 when the command started and 8.08 when it
ended, on 16 CPUs; the rise is the command's own processes (the build, the bundles, a process per
cell), not other programs. It is one run on one machine: 20 processes per cell for the waking
request, 5 minutes per row for the times of the first minute and 2 for its modules and heap. How
even it is, read from the single runs in the results file:

- **The waking request.** The 20 runs of a cell lie within 6 to 40 ms of each other in 31 of the 40
  cells and more than 40 ms apart (up to 65 ms) in the other nine; the widest are NestJS's plain eager row on `/ping`
  (398–463 ms) and Leyyo's bundled `@Lazy()` row on admin (193–258 ms). What is decided by little:
  the bundled eager rows on admin, the one bundled comparison that is not equal, with the ranges 10
  ms apart (225–234 against 244–283 ms).
- **The first minute.** Five minutes per row are few, and they follow the round more than the row.
  The rows alternate from run to run; the last round is the slowest minute of all ten rows, and the
  fourth the second slowest of nine (by the p50 at 60 s: 1.86 to 2.35 ms in the last round, 1.13 to
  1.52 ms in the first three). The slow rounds weigh more on Leyyo's plain eager row: its
  fourth round (2.13 ms) is as slow as its fifth (2.35 ms), where NestJS's eager row has one slow
  minute (1.89 ms) and four at 1.14 to 1.22 ms. So the upper end of every range of the later
  requests, on both sides, is those rounds, and a median of five is the third-slowest minute.

So a comparison of this run is read by its ranges first, a difference of medians inside overlapping
ranges is said as that, and a comparison whose range ends at `+0`, `−0`, `+1` or `−1` is one run
away from the other reading.

Node.js 24.22.1, darwin arm64, Apple M3 Max, 16 CPUs; `@leyyo/core` 2.0.216, `@leyyo/server` 2.0.105; `@nestjs/core` 12.6.3 on Express; esbuild 0.28.2; 20 fresh processes per cell for the waking request and 5 more for the memory; 5 minutes per row for the times and 2 more for the memory, 10 requests a second; median (min–max), a single value when every run gave the same.

#### The packages

| Row                          | Bundle                       | Size    |
| ---------------------------- | ---------------------------- | ------- |
| Leyyo, eager controllers     | `dist-bundle/eager-main.mjs` | 9.4 MB  |
| Leyyo, `@Lazy()` controllers | `dist-bundle/main.mjs`       | 10.3 MB |
| Leyyo, units (`lazyEntry`)   | `dist-bundle/units-main.mjs` | 9.9 MB  |
| NestJS, eager modules        | `dist-bundle/eager-main.mjs` | 10.9 MB |
| NestJS, `LazyModuleLoader`   | `dist-bundle/lazy-main.mjs`  | 11.4 MB |

| Side   | Written to be bundled       | Files | Lines |
| ------ | --------------------------- | ----- | ----- |
| Leyyo  | `leyyo/commands/bundle.cjs` | 1     | 26    |
| NestJS | `nest/commands/bundle.cjs`  | 1     | 36    |

#### The waking request, plain `node dist`: spawn to the answer

| Row                          | `/ping` (no area) | rentals (luxon)  | billing (stripe) | admin (exceljs)  |
| ---------------------------- | ----------------- | ---------------- | ---------------- | ---------------- |
| Leyyo, eager controllers     | 358 ms (343–374)  | 352 ms (345–400) | 351 ms (345–359) | 361 ms (352–413) |
| Leyyo, `@Lazy()` controllers | 125 ms (123–136)  | 133 ms (130–138) | 154 ms (149–184) | 218 ms (210–252) |
| Leyyo, units (`lazyEntry`)   | 134 ms (132–138)  | 139 ms (137–144) | 161 ms (157–190) | 225 ms (220–246) |
| NestJS, eager modules        | 414 ms (398–463)  | 413 ms (403–434) | 409 ms (397–460) | 422 ms (414–438) |
| NestJS, `LazyModuleLoader`   | 182 ms (178–227)  | 186 ms (182–221) | 206 ms (201–211) | 262 ms (255–292) |

#### After the waking request, plain `node dist`: memory

Modules loaded, area packages of the twenty, heap after a full collection, RSS from outside the process (medians).

| Row                          | `/ping` (no area)          | rentals (luxon)            | billing (stripe)           | admin (exceljs)            |
| ---------------------------- | -------------------------- | -------------------------- | -------------------------- | -------------------------- |
| Leyyo, eager controllers     | 1,923, 20, 44.9 MB, 176 MB | 1,923, 20, 44.9 MB, 176 MB | 1,923, 20, 45.1 MB, 176 MB | 1,923, 20, 45.6 MB, 180 MB |
| Leyyo, `@Lazy()` controllers | 149, 0, 17.2 MB, 108 MB    | 152, 1, 18.2 MB, 111 MB    | 370, 1, 20.6 MB, 116 MB    | 822, 1, 26.3 MB, 128 MB    |
| Leyyo, units (`lazyEntry`)   | 169, 0, 18.1 MB, 110 MB    | 171, 1, 18.9 MB, 111 MB    | 389, 1, 21.3 MB, 122 MB    | 841, 1, 27.0 MB, 132 MB    |
| NestJS, eager modules        | 2,579, 20, 46.9 MB, 180 MB | 2,579, 20, 47.0 MB, 180 MB | 2,579, 20, 46.9 MB, 181 MB | 2,579, 20, 47.6 MB, 184 MB |
| NestJS, `LazyModuleLoader`   | 866, 0, 19.2 MB, 107 MB    | 869, 1, 20.0 MB, 109 MB    | 1,087, 1, 22.4 MB, 118 MB  | 1,497, 1, 27.7 MB, 137 MB  |

#### The waking request, bundled, one file: spawn to the answer

| Row                          | `/ping` (no area) | rentals (luxon)  | billing (stripe) | admin (exceljs)  |
| ---------------------------- | ----------------- | ---------------- | ---------------- | ---------------- |
| Leyyo, eager controllers     | 220 ms (213–242)  | 223 ms (215–242) | 222 ms (216–259) | 231 ms (225–234) |
| Leyyo, `@Lazy()` controllers | 169 ms (165–173)  | 173 ms (168–205) | 174 ms (170–205) | 200 ms (193–258) |
| Leyyo, units (`lazyEntry`)   | 169 ms (165–185)  | 171 ms (167–203) | 174 ms (169–204) | 199 ms (190–221) |
| NestJS, eager modules        | 240 ms (232–271)  | 241 ms (234–272) | 239 ms (233–260) | 251 ms (244–283) |
| NestJS, `LazyModuleLoader`   | 167 ms (161–172)  | 169 ms (164–201) | 170 ms (165–200) | 193 ms (187–227) |

#### After the waking request, bundled, one file: memory

Heap after a full collection, RSS from outside the process (medians); a bundle is one file, so its module count says nothing.

| Row                          | `/ping` (no area) | rentals (luxon) | billing (stripe) | admin (exceljs) |
| ---------------------------- | ----------------- | --------------- | ---------------- | --------------- |
| Leyyo, eager controllers     | 31.0 MB, 182 MB   | 31.1 MB, 184 MB | 31.3 MB, 183 MB  | 31.7 MB, 187 MB |
| Leyyo, `@Lazy()` controllers | 18.2 MB, 143 MB   | 18.7 MB, 143 MB | 19.3 MB, 144 MB  | 22.8 MB, 151 MB |
| Leyyo, units (`lazyEntry`)   | 18.5 MB, 148 MB   | 18.9 MB, 150 MB | 19.5 MB, 149 MB  | 23.1 MB, 154 MB |
| NestJS, eager modules        | 31.5 MB, 171 MB   | 31.5 MB, 173 MB | 31.4 MB, 173 MB  | 32.2 MB, 179 MB |
| NestJS, `LazyModuleLoader`   | 19.5 MB, 143 MB   | 19.7 MB, 142 MB | 20.3 MB, 142 MB  | 23.1 MB, 151 MB |

#### The waking request, like with like

| Build, first request                 | Eager: Leyyo / NestJS                 | Lazy: `@Lazy()` / `LazyModuleLoader`  | Lazy: units / `LazyModuleLoader`      |
| ------------------------------------ | ------------------------------------- | ------------------------------------- | ------------------------------------- |
| plain `node dist`, `/ping` (no area) | +14% (+6 to +26): 358 / 414 ms        | +32% (+23 to +46): 125 / 182 ms       | +27% (+23 to +42): 134 / 182 ms       |
| plain `node dist`, rentals (luxon)   | +15% (+1 to +21): 352 / 413 ms        | +29% (+24 to +41): 133 / 186 ms       | +25% (+21 to +38): 139 / 186 ms       |
| plain `node dist`, billing (stripe)  | +14% (+10 to +25): 351 / 409 ms       | +25% (+9 to +30): 154 / 206 ms        | +22% (+6 to +26): 161 / 206 ms        |
| plain `node dist`, admin (exceljs)   | +14% (+0 to +20): 361 / 422 ms        | +17% (+1 to +28): 218 / 262 ms        | +14% (+4 to +25): 225 / 262 ms        |
| bundled, one file, `/ping` (no area) | equal (+8%, −4 to +21): 220 / 240 ms  | equal (−1%, −7 to +4): 169 / 167 ms   | equal (−1%, −15 to +4): 169 / 167 ms  |
| bundled, one file, rentals (luxon)   | equal (+7%, −3 to +21): 223 / 241 ms  | equal (−3%, −25 to +17): 173 / 169 ms | equal (−1%, −23 to +17): 171 / 169 ms |
| bundled, one file, billing (stripe)  | equal (+7%, −11 to +17): 222 / 239 ms | equal (−3%, −25 to +15): 174 / 170 ms | equal (−2%, −24 to +16): 174 / 170 ms |
| bundled, one file, admin (exceljs)   | +8% (+4 to +21): 231 / 251 ms         | equal (−4%, −38 to +15): 200 / 193 ms | equal (−3%, −19 to +16): 199 / 193 ms |

#### Plain against bundled, each row against itself

(plain − bundled) / plain of the medians, positive when the bundle is faster.

| Row                          | `/ping` (no area)               | rentals (luxon)                       | billing (stripe)                      | admin (exceljs)                       |
| ---------------------------- | ------------------------------- | ------------------------------------- | ------------------------------------- | ------------------------------------- |
| Leyyo, eager controllers     | +38% (+29 to +43): 358 → 220 ms | +37% (+30 to +46): 352 → 223 ms       | +37% (+25 to +40): 351 → 222 ms       | +36% (+34 to +46): 361 → 231 ms       |
| Leyyo, `@Lazy()` controllers | −36% (−41 to −21): 125 → 169 ms | −31% (−58 to −22): 133 → 173 ms       | equal (−13%, −38 to +8): 154 → 174 ms | equal (+8%, −23 to +23): 218 → 200 ms |
| Leyyo, units (`lazyEntry`)   | −26% (−40 to −20): 134 → 169 ms | −23% (−48 to −16): 139 → 171 ms       | equal (−8%, −30 to +11): 161 → 174 ms | equal (+12%, −1 to +23): 225 → 199 ms |
| NestJS, eager modules        | +42% (+32 to +50): 414 → 240 ms | +42% (+33 to +46): 413 → 241 ms       | +42% (+35 to +49): 409 → 239 ms       | +40% (+32 to +44): 422 → 251 ms       |
| NestJS, `LazyModuleLoader`   | +8% (+3 to +29): 182 → 167 ms   | equal (+9%, −10 to +26): 186 → 169 ms | +17% (+1 to +22): 206 → 170 ms        | +26% (+11 to +36): 262 → 193 ms       |

#### The first minute, plain `node dist`

| Row                          | After the spawn | Requests answered | Time answering, the waking request included | p50 of the later requests | p99                    | Modules, area packages | Heap after `gc()` | RSS              |
| ---------------------------- | --------------- | ----------------- | ------------------------------------------- | ------------------------- | ---------------------- | ---------------------- | ----------------- | ---------------- |
| Leyyo, eager controllers     | 1 s             | 7                 | 400 ms (379–419)                            | 2.53 ms (2.01–3.20)       | 9.18 ms (8.32–11.68)   | 1,923, 20              | 45.3 MB           | 176 MB (174–179) |
|                              | 10 s            | 97                | 585 ms (534–669)                            | 1.82 ms (1.56–2.56)       | 4.63 ms (3.75–6.93)    | 1,923, 20              | 45.9 MB           | 177 MB (175–180) |
|                              | 30 s            | 297               | 903 ms (838–1,174)                          | 1.60 ms (1.47–2.48)       | 3.62 ms (2.82–7.51)    | 1,923, 20              | 46.2 MB           | 187 MB (186–191) |
|                              | 60 s            | 597               | 1,333 ms (1,247–1,854)                      | 1.50 ms (1.40–2.35)       | 3.26 ms (2.54–5.89)    | 1,923, 20              | 46.5 MB           | 208 MB (207–212) |
| Leyyo, `@Lazy()` controllers | 1 s             | 9                 | 220 ms (217–234)                            | 2.28 ms (2.02–2.63)       | 47.46 ms (46.88–53.47) | 377, 3                 | 22.1 MB           | 118 MB (114–118) |
|                              | 10 s            | 99                | 362 ms (358–446)                            | 1.52 ms (1.48–2.31)       | 6.76 ms (6.36–7.28)    | 377, 3                 | 22.4 MB           | 119 MB (115–119) |
|                              | 30 s            | 299               | 674 ms (651–901)                            | 1.52 ms (1.45–2.24)       | 3.62 ms (2.85–4.86)    | 377, 3                 | 22.7 MB           | 126 MB (122–127) |
|                              | 60 s            | 599               | 1,106 ms (1,059–1,545)                      | 1.45 ms (1.37–2.16)       | 3.03 ms (2.63–5.94)    | 377, 3                 | 23.0 MB           | 141 MB (139–147) |
| Leyyo, units (`lazyEntry`)   | 1 s             | 9                 | 228 ms (222–242)                            | 2.36 ms (2.18–2.71)       | 48.90 ms (46.45–53.14) | 394, 3                 | 22.7 MB           | 116 MB (114–117) |
|                              | 10 s            | 99                | 383 ms (370–464)                            | 1.70 ms (1.57–2.41)       | 5.65 ms (5.21–6.70)    | 394, 3                 | 23.0 MB           | 119 MB (117–121) |
|                              | 30 s            | 299               | 695 ms (662–905)                            | 1.57 ms (1.45–2.27)       | 3.29 ms (2.86–5.07)    | 394, 3                 | 23.2 MB           | 125 MB (125–127) |
|                              | 60 s            | 599               | 1,123 ms (1,070–1,550)                      | 1.48 ms (1.38–2.16)       | 2.86 ms (2.66–5.16)    | 394, 3                 | 23.6 MB           | 141 MB (140–143) |
| NestJS, eager modules        | 1 s             | 6                 | 449 ms (442–464)                            | 1.65 ms (1.38–1.86)       | 2.69 ms (2.35–3.10)    | 2,579, 20              | 47.1 MB           | 180 MB (179–181) |
|                              | 10 s            | 96                | 575 ms (562–643)                            | 1.28 ms (1.27–1.87)       | 2.86 ms (2.41–3.37)    | 2,579, 20              | 47.5 MB           | 181 MB (181–182) |
|                              | 30 s            | 296               | 826 ms (809–1,036)                          | 1.21 ms (1.20–1.86)       | 2.42 ms (2.34–3.47)    | 2,579, 20              | 47.7 MB           | 183 MB (182–184) |
|                              | 60 s            | 596               | 1,201 ms (1,153–1,656)                      | 1.20 ms (1.14–1.89)       | 2.49 ms (2.25–4.76)    | 2,579, 20              | 47.9 MB           | 195 MB (195–197) |
| NestJS, `LazyModuleLoader`   | 1 s             | 8                 | 275 ms (267–291)                            | 2.05 ms (1.72–2.68)       | 51.75 ms (47.44–54.33) | 1,094, 3               | 23.6 MB           | 123 MB (122–124) |
|                              | 10 s            | 98                | 419 ms (403–488)                            | 1.55 ms (1.41–2.12)       | 5.21 ms (4.95–6.80)    | 1,094, 3               | 23.9 MB           | 124 MB (123–125) |
|                              | 30 s            | 298               | 736 ms (682–919)                            | 1.52 ms (1.37–2.04)       | 2.69 ms (2.49–4.80)    | 1,094, 3               | 24.1 MB           | 133 MB (132–134) |
|                              | 60 s            | 598               | 1,157 ms (1,072–1,472)                      | 1.43 ms (1.30–1.90)       | 2.66 ms (2.41–4.63)    | 1,094, 3               | 24.4 MB           | 143 MB (143–144) |

#### The first minute, bundled, one file

| Row                          | After the spawn | Requests answered | Time answering, the waking request included | p50 of the later requests | p99                    | Modules, area packages | Heap after `gc()` | RSS              |
| ---------------------------- | --------------- | ----------------- | ------------------------------------------- | ------------------------- | ---------------------- | ---------------------- | ----------------- | ---------------- |
| Leyyo, eager controllers     | 1 s             | 8                 | 264 ms (263–269)                            | 2.23 ms (2.01–2.56)       | 8.39 ms (8.21–10.42)   | –                      | 31.6 MB           | 184 MB (180–186) |
|                              | 10 s            | 98                | 418 ms (414–445)                            | 1.67 ms (1.62–1.81)       | 4.39 ms (3.74–5.15)    | –                      | 32.1 MB           | 186 MB (181–188) |
|                              | 30 s            | 298               | 733 ms (714–856)                            | 1.55 ms (1.47–1.92)       | 3.55 ms (2.96–3.99)    | –                      | 32.4 MB           | 193 MB (189–195) |
|                              | 60 s            | 598               | 1,171 ms (1,132–1,504)                      | 1.46 ms (1.39–1.99)       | 2.98 ms (2.73–4.31)    | –                      | 32.7 MB           | 209 MB (205–211) |
| Leyyo, `@Lazy()` controllers | 1 s             | 9                 | 227 ms (225–229)                            | 2.52 ms (2.42–2.96)       | 17.12 ms (16.07–17.58) | –                      | 20.0 MB           | 147 MB (147–148) |
|                              | 10 s            | 99                | 381 ms (368–402)                            | 1.61 ms (1.54–1.84)       | 4.87 ms (4.48–10.59)   | –                      | 20.6 MB           | 149 MB (149–150) |
|                              | 30 s            | 299               | 689 ms (643–889)                            | 1.50 ms (1.39–2.24)       | 3.39 ms (2.89–4.40)    | –                      | 20.9 MB           | 151 MB (150–152) |
|                              | 60 s            | 599               | 1,113 ms (1,041–1,490)                      | 1.43 ms (1.33–2.10)       | 3.27 ms (2.80–4.03)    | –                      | 21.2 MB           | 165 MB (163–165) |
| Leyyo, units (`lazyEntry`)   | 1 s             | 9                 | 225 ms (224–241)                            | 2.55 ms (2.39–2.96)       | 17.11 ms (15.85–19.77) | –                      | 20.1 MB           | 151 MB (150–153) |
|                              | 10 s            | 99                | 379 ms (367–464)                            | 1.66 ms (1.57–2.65)       | 4.78 ms (4.25–8.34)    | –                      | 20.7 MB           | 152 MB (151–155) |
|                              | 30 s            | 299               | 687 ms (649–911)                            | 1.53 ms (1.43–2.36)       | 2.88 ms (2.67–4.46)    | –                      | 21.0 MB           | 155 MB (153–158) |
|                              | 60 s            | 599               | 1,125 ms (1,044–1,493)                      | 1.47 ms (1.34–2.11)       | 2.76 ms (2.58–4.55)    | –                      | 21.3 MB           | 171 MB (169–173) |
| NestJS, eager modules        | 1 s             | 8                 | 269 ms (268–279)                            | 1.79 ms (1.55–1.87)       | 2.80 ms (2.56–3.20)    | –                      | 31.7 MB           | 177 MB (174–178) |
|                              | 10 s            | 98                | 396 ms (386–519)                            | 1.33 ms (1.21–2.32)       | 2.85 ms (2.71–6.89)    | –                      | 32.0 MB           | 178 MB (175–179) |
|                              | 30 s            | 298               | 663 ms (625–872)                            | 1.32 ms (1.16–1.89)       | 2.98 ms (2.30–5.66)    | –                      | 32.2 MB           | 181 MB (177–182) |
|                              | 60 s            | 598               | 1,049 ms (972–1,410)                        | 1.27 ms (1.13–1.86)       | 2.42 ms (2.30–5.39)    | –                      | 32.4 MB           | 184 MB (179–192) |
| NestJS, `LazyModuleLoader`   | 1 s             | 9                 | 217 ms (215–224)                            | 1.98 ms (1.87–2.53)       | 13.99 ms (12.50–15.30) | –                      | 20.8 MB           | 145 MB (142–148) |
|                              | 10 s            | 99                | 354 ms (348–435)                            | 1.49 ms (1.36–2.26)       | 3.88 ms (3.66–6.46)    | –                      | 21.3 MB           | 147 MB (144–150) |
|                              | 30 s            | 299               | 685 ms (600–858)                            | 1.59 ms (1.26–2.12)       | 2.89 ms (2.55–4.39)    | –                      | 21.4 MB           | 153 MB (150–155) |
|                              | 60 s            | 599               | 1,147 ms (967–1,483)                        | 1.52 ms (1.20–2.06)       | 3.19 ms (2.41–4.65)    | –                      | 21.7 MB           | 166 MB (162–169) |

#### The first minute, like with like

| Build, measure (Leyyo / NestJS; ms, MB)         | Eager: Leyyo / NestJS                  | Lazy: `@Lazy()` / `LazyModuleLoader`   | Lazy: units / `LazyModuleLoader`      |
| ----------------------------------------------- | -------------------------------------- | -------------------------------------- | ------------------------------------- |
| plain `node dist`, the waking request (rentals) | +14% (+8 to +21): 376 / 438            | +26% (+19 to +33): 152 / 207           | +23% (+17 to +30): 159 / 207          |
| plain `node dist`, time answering at 1 s        | +11% (+5 to +18): 400 / 449            | +20% (+12 to +25): 220 / 275           | +17% (+9 to +24): 228 / 275           |
| plain `node dist`, time answering at 10 s       | equal (−2%, −19 to +17): 585 / 575     | equal (+13%, −11 to +27): 362 / 419    | equal (+9%, −15 to +24): 383 / 419    |
| plain `node dist`, time answering at 30 s       | equal (−9%, −45 to +19): 903 / 826     | equal (+9%, −32 to +29): 674 / 736     | equal (+6%, −33 to +28): 695 / 736    |
| plain `node dist`, time answering at 60 s       | equal (−11%, −61 to +25): 1333 / 1201  | equal (+4%, −44 to +28): 1106 / 1157   | equal (+3%, −45 to +27): 1123 / 1157  |
| plain `node dist`, p50 at 60 s                  | equal (−25%, −107 to +26): 1.50 / 1.20 | equal (−2%, −66 to +28): 1.45 / 1.43   | equal (−4%, −66 to +27): 1.48 / 1.43  |
| plain `node dist`, p99 at 60 s                  | equal (−31%, −162 to +47): 3.26 / 2.49 | equal (−14%, −146 to +43): 3.03 / 2.66 | equal (−8%, −114 to +43): 2.86 / 2.66 |
| plain `node dist`, heap at 60 s                 | +3%: 46.5 / 47.9                       | +6%: 23.0 / 24.4                       | +3%: 23.6 / 24.4                      |
| plain `node dist`, RSS at 1 s                   | equal (+3%, +0 to +4): 176 / 180       | +4% (+3 to +8): 118 / 123              | +5% (+4 to +7): 116 / 123             |
| plain `node dist`, RSS at 60 s                  | −7% (−8 to −5): 208 / 195              | equal (+2%, −3 to +3): 141 / 143       | equal (+2%, −0 to +3): 141 / 143      |
| bundled, one file, the waking request (rentals) | +5% (+3 to +10): 241 / 255             | equal (−1%, −3 to +3): 190 / 189       | equal (−1%, −10 to +3): 190 / 189     |
| bundled, one file, time answering at 1 s        | equal (+2%, −0 to +6): 264 / 269       | −5% (−6 to −0): 227 / 217              | equal (−4%, −12 to −0): 225 / 217     |
| bundled, one file, time answering at 10 s       | equal (−6%, −15 to +20): 418 / 396     | equal (−8%, −16 to +15): 381 / 354     | equal (−7%, −34 to +15): 379 / 354    |
| bundled, one file, time answering at 30 s       | equal (−11%, −37 to +18): 733 / 663    | equal (−1%, −48 to +25): 689 / 685     | equal (−0%, −52 to +24): 687 / 685    |
| bundled, one file, time answering at 60 s       | equal (−12%, −55 to +20): 1171 / 1049  | equal (+3%, −54 to +30): 1113 / 1147   | equal (+2%, −54 to +30): 1125 / 1147  |
| bundled, one file, p50 at 60 s                  | equal (−15%, −75 to +25): 1.46 / 1.27  | equal (+6%, −74 to +35): 1.43 / 1.52   | equal (+4%, −75 to +35): 1.47 / 1.52  |
| bundled, one file, p99 at 60 s                  | equal (−23%, −88 to +49): 2.98 / 2.42  | equal (−3%, −67 to +40): 3.27 / 3.19   | equal (+14%, −88 to +45): 2.76 / 3.19 |
| bundled, one file, heap at 60 s                 | −1%: 32.7 / 32.4                       | +2%: 21.2 / 21.7                       | +2%: 21.3 / 21.7                      |
| bundled, one file, RSS at 1 s                   | −4% (−7 to −1): 184 / 177              | equal (−1%, −4 to +1): 147 / 145       | −4% (−8 to −2): 151 / 145             |
| bundled, one file, RSS at 60 s                  | −14% (−18 to −7): 209 / 184            | equal (+1%, −2 to +4): 165 / 166       | equal (−3%, −7 to +0): 171 / 166      |

Every run and every request: `results/first-minute-2026-12-12.json`; the run took 4,443 s.

### Warmed after listen

`--rows leyyo-eager,leyyo-eager-warm,nest-eager --suffix warm`, 2026-12-12 20:10–20:55, `@leyyo/core`
2.0.224 and `@leyyo/server` 2.0.108; the full counts as above (20 waking requests per cell, five
minutes per row). The run waited for the one-minute load to fall below 4; it stayed between 2.2
and 6.6 (median 4.0) while it ran, macOS's file sync and indexing included, the same for every row.
Every run and request: `results/first-minute-2026-12-12-warm.json`.

The row `leyyo-eager-warm` is `leyyo-eager` with `SERVER_SHOULD_WARM_UP=true`: once the server
listens, it creates each route's controller and what it injects, one route per `setImmediate`, so
the first call of an area finds them made. The first call of billing is the second request of each
minute (coupons, billing, rentals in turn); median (min–max) of five minutes:

| Build                                  | Leyyo, default        | Leyyo, warmed after listen | NestJS, eager       |
| -------------------------------------- | --------------------- | -------------------------- | ------------------- |
| plain `node dist`, first billing call  | 10.01 ms (5.11–16.53) | 2.35 ms (1.30–3.84)        | 2.88 ms (1.72–5.81) |
| plain `node dist`, second billing call | 1.81 ms               | 1.87 ms                    | 2.02 ms             |
| bundled, first billing call            | 8.74 ms (7.65–12.36)  | 3.39 ms (1.03–3.93)        | 2.15 ms (1.14–5.03) |
| bundled, second billing call           | 1.98 ms               | 1.91 ms                    | 1.82 ms             |
| plain, p99 at 1 s                      | 9.66 ms (5.03–16.05)  | 3.71 ms (2.91–4.34)        | 3.36 ms (2.61–5.76) |
| bundled, p99 at 1 s                    | 8.35 ms (7.48–11.79)  | 3.81 ms (1.68–4.66)        | 2.93 ms (2.42–5.01) |

- **Warmed, the first call of an area is equal to NestJS**: the ranges overlap on both builds,
  where the default row is 3.5 to 4 times slower with the ranges apart.
- **The cost moves to the first second after listen.** A waking request that is itself heavy
  shares that second with the warm-up: the waking request on admin (exceljs) took 406 against 389
  ms plain and 268 against 244 ms bundled, the default row against the warmed one. Leyyo is
  still ahead of NestJS there plain (406 against 467 ms) and equal bundled (268 against 272 ms).
  On `/ping`, rentals and billing the waking request is unchanged.
- **Memory**: the heap after a full collection is 1.4 MB larger after the minute (48.0 against 46.6
  MB plain, 34.1 against 32.7 MB bundled): every controller is made, also those the minute never
  called.
- The other first-minute figures of the warmed row are those of the default row within their
  ranges; NestJS keeps its lead on the later p50 and on RSS at 60 s bundled, as above.
- Warming is off by default; the sample turns it on only through the variable, with no change to
  its code.
- The waking request here comes as soon as the port opens, as a function platform sends it. Since
  `@leyyo/server` 2.0.109 `httpServer.isWarm` stays false until every route is warmed, and
  `@leyyo/app-infra` 2.0.34 answers `/infra/startup` and `/infra/ready` with 503 until then, so on
  Kubernetes no request meets the warm-up. That moves the cost into the start rather than removing
  it, and the sample has no probe, so no row measures it.

### Split into chunks

`--only wake --builds bundled,split --suffix split`, 2026-12-14 15:40–15:44, `@leyyo/core` 2.0.236
and `@leyyo/server` 2.0.111; every run in `results/first-minute-2026-12-14-split.json`. The load
was 6.2 to 13.5, from other programs: the times are longer than on a quiet machine, but the builds
and rows take turns run by run, so they share the load. nvl-t992 asserts that every row of the
split build answers rentals, billing, admin and `/reports`. The waking request, spawn to the
answer, median of 20, one file → split:

| Row                          | `/ping`   | rentals   | billing   | admin     |
| ---------------------------- | --------- | --------- | --------- | --------- |
| Leyyo, `@Lazy()` controllers | 174 → 101 | 188 → 117 | 180 → 109 | 210 → 160 |
| Leyyo, units (`lazyEntry`)   | 170 → 106 | 184 → 119 | 176 → 111 | 206 → 160 |
| NestJS, `LazyModuleLoader`   | 185 → 115 | 186 → 121 | 187 → 123 | 213 → 167 |
| Leyyo, eager controllers     | 233 → 221 | 243 → 233 | 236 → 222 | 244 → 235 |
| NestJS, eager modules        | 267 → 250 | 269 → 253 | 266 → 251 | 281 → 264 |

- Split, a lazy row wakes 22 to 42 % faster on both sides: the one file is read whole at the
  start, lazy areas included; split, an area's chunk is read on its first request. An eager row
  gains about 5 %: it imports every area at the start either way.
- Leyyo's lazy rows against `LazyModuleLoader` are equal in every cell split, as in one file, the
  ranges overlapping; Leyyo's medians are 2 to 13 % lower.
- The RSS after the waking request, split: Leyyo's lazy rows 92 to 118 MB (131 to 146 MB in one
  file), NestJS's 101 to 121 MB (144 to 155 MB); the eager rows about 20 MB lower, their heap after
  a collection 5 to 7 MB higher.
- So the function packages of a lazy application want the split build on either side; one file
  takes back most of what lazy loading saves at the start.

### Again on `@leyyo/core` 2.0.226

`--rows leyyo-eager,leyyo-eager-warm,nest-eager --suffix 226`, 2026-12-13 02:24–03:10,
`@leyyo/core` 2.0.226 and `@leyyo/server` 2.0.109; every run in
`results/first-minute-2026-12-12-226.json` (the date of the file is UTC). The load was 0.4 to 1.6
for most of it, but rose to 12 between 02:31 and 02:39, in the rounds of the waking request, which
take the rows in turn; the minutes, which hold the first call of an area, came after it at a load
under 2. First billing call, median (min–max) of five minutes:

| Build             | Leyyo, default      | Leyyo, warmed after listen | NestJS, eager       |
| ----------------- | ------------------- | -------------------------- | ------------------- |
| plain `node dist` | 3.91 ms (3.28–4.42) | 1.18 ms (0.60–2.56)        | 1.00 ms (0.57–1.42) |
| bundled           | 3.23 ms (2.85–3.50) | 0.90 ms (0.72–1.49)        | 0.63 ms (0.58–1.39) |

All three are lower than in the run of 2026-12-12 because the machine was quieter; the order did
not change. Leyyo's default is still 4 to 5 times NestJS's, with the ranges apart; warmed it is
equal, the ranges overlap. The waking request: Leyyo ahead as before, 383 to 398 against 461 to
481 ms plain, 235 to 248 against 271 to 283 ms bundled; admin with the warm-up 421 ms plain and 273
ms bundled, against 394 and 248 ms without.

### Again on `@leyyo/core` 2.0.235

`--only minute --rows leyyo-eager,nest-eager --builds plain --suffix 235`, 2026-12-14 14:09–14:23,
`@leyyo/core` 2.0.235, `@leyyo/server` 2.0.111 and `@leyyo/server-node` 2.0.29 (less garbage per
request); every run in `results/first-minute-2026-12-14-235.json`. The load was 1.6 to 2.3 (a run
started at 13:52 under a load of 17 from other programs was thrown away). At 60 s, median (min–max)
of five minutes:

| Measure                   | Leyyo, eager         | NestJS, eager          |
| ------------------------- | -------------------- | ---------------------- |
| time answering            | 1,355 ms (978–1,569) | 1,307 ms (1,259–1,516) |
| p50 of the later requests | 1.57 ms (0.56–1.70)  | 1.39 ms (1.30–1.66)    |
| p99                       | 3.09 ms (2.64–3.81)  | 2.69 ms (2.53–3.27)    |
| heap after `gc()`         | 46.6 MB              | 48.0 MB                |
| RSS                       | 210 MB (207–212)     | 196 MB (193–199)       |

The time is equal, the ranges overlap (on 2.0.216 the p50 was 1.50 against 1.20 ms, apart); the RSS
at 60 s is still 7 % above NestJS's, the ranges apart, as on 2.0.216.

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

- **Other Leyyo packages than the run on the developer machine.** These two runs are on
  `@leyyo/core` 2.0.184, `@leyyo/server` 2.0.92 and `@leyyo/server-node` 2.0.26; the tables of "On
  the developer machine" are on 2.0.216, 2.0.105 and 2.0.27 (2026-12-12), and the developer-machine
  numbers this section quotes are of the run of 2026-12-10 on 2.0.180, 2.0.87 and 2.0.25 (its
  results file). NestJS and every other package are the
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
- **Against the developer machine, run of 2026-12-10** (16 CPUs, macOS, and Leyyo packages five
  and four versions older, so machine and version are mixed here; the run of 2026-12-12 is not
  set beside the container here). As plain files every row wakes 1.7 to 2.8 times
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

### One vCPU again, on the versions of 2026-12-24

The same two container runs on the versions of the move: with `--memory=512m` from 01:50 to 03:26
local time (5,783 s) and with `--memory=1024m` from 03:26 to 05:02 (5,772 s), the load average 4.5
at the start, 2.6 between and 3.3 at the end, nothing else measured on the machine. `@leyyo/core`
2.0.277, `@leyyo/server` 2.0.143; NestJS 12.6.3 on Express; Node.js 24.22.1 (`node:24.22.1`,
linux arm64). The results files are `results/first-minute-2026-12-23-linux-1cpu-512m.json` and
`results/first-minute-2026-12-24-linux-1cpu-1024m.json` (named by the day in UTC).

#### 512 MB: the waking request, plain `node dist`: spawn to the answer

| Row                                           | `/ping` (no area)      | rentals (luxon)        | billing (stripe)       | admin (exceljs)        |
| --------------------------------------------- | ---------------------- | ---------------------- | ---------------------- | ---------------------- |
| Leyyo, eager controllers                      | 1,138 ms (1,103–1,273) | 1,118 ms (1,088–1,168) | 1,113 ms (1,076–1,152) | 1,143 ms (1,106–1,181) |
| Leyyo, eager controllers, warmed after listen | 1,128 ms (1,077–1,150) | 1,122 ms (1,092–1,171) | 1,104 ms (1,081–1,141) | 1,161 ms (1,134–1,231) |
| Leyyo, `@Lazy()` controllers                  | 271 ms (225–289)       | 249 ms (237–290)       | 329 ms (284–347)       | 625 ms (602–643)       |
| Leyyo, units (`lazyEntry`)                    | 273 ms (251–363)       | 297 ms (263–334)       | 353 ms (345–372)       | 650 ms (631–689)       |
| NestJS, eager modules                         | 1,394 ms (1,350–1,480) | 1,381 ms (1,350–1,437) | 1,389 ms (1,344–1,415) | 1,408 ms (1,376–1,478) |
| NestJS, `LazyModuleLoader`                    | 567 ms (533–784)       | 555 ms (535–598)       | 618 ms (590–643)       | 910 ms (891–979)       |

#### 512 MB: the waking request, like with like

| Build, first request                 | Eager: Leyyo / NestJS                 | Eager: Leyyo warmed after listen / NestJS | Lazy: `@Lazy()` / `LazyModuleLoader`   | Lazy: units / `LazyModuleLoader`       |
| ------------------------------------ | ------------------------------------- | ----------------------------------------- | -------------------------------------- | -------------------------------------- |
| plain `node dist`, `/ping` (no area) | +18% (+6 to +25): 1,138 / 1,394 ms    | +19% (+15 to +27): 1,128 / 1,394 ms       | +52% (+46 to +71): 271 / 567 ms        | +52% (+32 to +68): 273 / 567 ms        |
| plain `node dist`, rentals (luxon)   | +19% (+13 to +24): 1,118 / 1,381 ms   | +19% (+13 to +24): 1,122 / 1,381 ms       | +55% (+46 to +60): 249 / 555 ms        | +46% (+38 to +56): 297 / 555 ms        |
| plain `node dist`, billing (stripe)  | +20% (+14 to +24): 1,113 / 1,389 ms   | +21% (+15 to +24): 1,104 / 1,389 ms       | +47% (+41 to +56): 329 / 618 ms        | +43% (+37 to +46): 353 / 618 ms        |
| plain `node dist`, admin (exceljs)   | +19% (+14 to +25): 1,143 / 1,408 ms   | +18% (+11 to +23): 1,161 / 1,408 ms       | +31% (+28 to +38): 625 / 910 ms        | +29% (+23 to +36): 650 / 910 ms        |
| bundled, one file, `/ping` (no area) | equal (+12%, −1 to +28): 381 / 433 ms | equal (+7%, −11 to +21): 402 / 433 ms     | equal (+7%, −23 to +22): 261 / 280 ms  | equal (+2%, −97 to +23): 276 / 280 ms  |
| bundled, one file, rentals (luxon)   | equal (+1%, −24 to +13): 406 / 410 ms | equal (+0%, −17 to +12): 410 / 410 ms     | equal (−9%, −72 to +14): 285 / 261 ms  | equal (−10%, −68 to +14): 287 / 261 ms |
| bundled, one file, billing (stripe)  | equal (+3%, −4 to +18): 394 / 407 ms  | equal (+3%, −6 to +18): 394 / 407 ms      | equal (+1%, −51 to +17): 271 / 273 ms  | equal (−1%, −27 to +20): 277 / 273 ms  |
| bundled, one file, admin (exceljs)   | equal (+8%, −13 to +16): 413 / 451 ms | equal (−1%, −21 to +12): 456 / 451 ms     | equal (−4%, −186 to +10): 320 / 307 ms | equal (−4%, −30 to +10): 318 / 307 ms  |

#### 512 MB: the first minute, like with like

| Build, measure (Leyyo / NestJS; ms, MB)         | Eager: Leyyo / NestJS                | Eager: Leyyo warmed after listen / NestJS | Lazy: `@Lazy()` / `LazyModuleLoader` | Lazy: units / `LazyModuleLoader`     |
| ----------------------------------------------- | ------------------------------------ | ----------------------------------------- | ------------------------------------ | ------------------------------------ |
| plain `node dist`, the waking request (rentals) | +14% (+12 to +32): 1284 / 1492       | +24% (+7 to +33): 1128 / 1492             | +55% (+51 to +59): 256 / 567         | +49% (+46 to +52): 290 / 567         |
| plain `node dist`, time answering at 1 s        | +14% (+12 to +32): 1284 / 1492       | +24% (+7 to +33): 1128 / 1492             | +46% (+43 to +51): 354 / 652         | +43% (+33 to +44): 373 / 652         |
| plain `node dist`, time answering at 10 s       | +13% (+11 to +30): 1356 / 1553       | +23% (+6 to +31): 1197 / 1553             | +42% (+40 to +46): 420 / 723         | +39% (+30 to +40): 442 / 723         |
| plain `node dist`, time answering at 30 s       | +11% (+9 to +27): 1505 / 1687        | +20% (+4 to +28): 1342 / 1687             | +36% (+35 to +39): 561 / 873         | +32% (+26 to +35): 590 / 873         |
| plain `node dist`, time answering at 60 s       | +8% (+6 to +23): 1724 / 1879         | +18% (+2 to +24): 1549 / 1879             | +30% (+29 to +33): 767 / 1089        | +26% (+18 to +29): 804 / 1089        |
| plain `node dist`, p50 at 60 s                  | equal (−12%, −19 to +3): 0.71 / 0.63 | equal (−11%, −18 to +5): 0.70 / 0.63      | equal (+4%, −1 to +9): 0.69 / 0.72   | equal (+2%, −4 to +8): 0.71 / 0.72   |
| plain `node dist`, p99 at 60 s                  | −18% (−29 to −6): 1.24 / 1.05        | equal (−4%, −13 to +6): 1.09 / 1.05       | equal (+5%, −23 to +17): 1.12 / 1.19 | equal (+5%, −94 to +19): 1.13 / 1.19 |
| plain `node dist`, heap at 60 s                 | +0%: 45.1 / 45.2                     | −3%: 46.5 / 45.2                          | equal (+0%): 23.7 / 23.7             | −2%: 24.3 / 23.7                     |
| plain `node dist`, RSS at 1 s                   | +2% (+1 to +4): 122 / 124            | equal (+2%, +1 to +4): 122 / 124          | equal (−1%, −2 to +1): 94 / 93       | equal (−1%, −3 to +1): 94 / 93       |
| plain `node dist`, RSS at 60 s                  | equal (−4%, −5 to +1): 135 / 130     | −5% (−7 to −2): 137 / 130                 | −4% (−6 to −4): 106 / 102            | −4% (−6 to −4): 107 / 102            |
| bundled, one file, the waking request (rentals) | equal (−1%, −13 to +4): 412 / 406    | equal (+1%, −13 to +8): 400 / 406         | equal (−9%, −19 to +5): 268 / 245    | equal (−6%, −19 to +6): 260 / 245    |
| bundled, one file, time answering at 1 s        | equal (−2%, −13 to +3): 421 / 411    | equal (+1%, −13 to +8): 406 / 411         | equal (−11%, −20 to +3): 287 / 258   | equal (−7%, −20 to +4): 277 / 258    |
| bundled, one file, time answering at 10 s       | equal (−5%, −13 to +1): 493 / 471    | equal (−1%, −13 to +5): 475 / 471         | equal (−11%, −17 to +1): 356 / 321   | equal (−8%, −18 to +3): 346 / 321    |
| bundled, one file, time answering at 30 s       | −7% (−12 to −2): 641 / 599           | equal (−3%, −13 to +2): 618 / 599         | −8% (−15 to −1): 492 / 454           | equal (−8%, −15 to +1): 491 / 454    |
| bundled, one file, time answering at 60 s       | −8% (−12 to −6): 842 / 782           | −5% (−13 to −1): 821 / 782                | −7% (−13 to −2): 689 / 646           | −8% (−13 to −1): 700 / 646           |
| bundled, one file, p50 at 60 s                  | −16% (−19 to −7): 0.70 / 0.61        | −13% (−19 to −8): 0.69 / 0.61             | −7% (−11 to −2): 0.68 / 0.64         | −6% (−12 to −2): 0.68 / 0.64         |
| bundled, one file, p99 at 60 s                  | equal (−14%, −33 to +0): 1.16 / 1.02 | equal (−4%, −23 to +0): 1.06 / 1.02       | equal (−10%, −15 to +5): 1.21 / 1.09 | equal (−6%, −9 to +12): 1.16 / 1.09  |
| bundled, one file, heap at 60 s                 | −2%: 33.3 / 32.5                     | −6% (−7 to −6): 34.6 / 32.5               | equal (−0%): 21.7 / 21.7             | −1%: 21.8 / 21.7                     |
| bundled, one file, RSS at 1 s                   | equal (−1%, −1 to −0): 144 / 142     | −3% (−4 to −2): 146 / 142                 | equal (+0%, −4 to +2): 120 / 120     | equal (−2%, −6 to −0): 123 / 120     |
| bundled, one file, RSS at 60 s                  | −4% (−7 to −1): 156 / 150            | −4% (−8 to −2): 156 / 150                 | equal (−1%, −2 to +1): 132 / 131     | −3% (−4 to −2): 135 / 131            |

#### 1024 MB: the waking request, plain `node dist`: spawn to the answer

| Row                                           | `/ping` (no area)      | rentals (luxon)        | billing (stripe)       | admin (exceljs)        |
| --------------------------------------------- | ---------------------- | ---------------------- | ---------------------- | ---------------------- |
| Leyyo, eager controllers                      | 1,096 ms (1,070–1,476) | 1,107 ms (1,085–1,155) | 1,095 ms (1,067–1,128) | 1,122 ms (1,092–1,168) |
| Leyyo, eager controllers, warmed after listen | 1,095 ms (1,061–1,185) | 1,106 ms (1,086–1,145) | 1,099 ms (1,058–1,158) | 1,167 ms (1,126–1,208) |
| Leyyo, `@Lazy()` controllers                  | 249 ms (222–268)       | 255 ms (240–283)       | 326 ms (277–352)       | 617 ms (599–664)       |
| Leyyo, units (`lazyEntry`)                    | 262 ms (250–293)       | 304 ms (288–348)       | 359 ms (345–372)       | 659 ms (635–706)       |
| NestJS, eager modules                         | 1,371 ms (1,334–1,466) | 1,381 ms (1,343–1,415) | 1,389 ms (1,332–1,457) | 1,403 ms (1,377–1,473) |
| NestJS, `LazyModuleLoader`                    | 564 ms (535–592)       | 557 ms (539–586)       | 622 ms (602–663)       | 913 ms (898–952)       |

#### 1024 MB: the waking request, like with like

| Build, first request                 | Eager: Leyyo / NestJS                      | Eager: Leyyo warmed after listen / NestJS | Lazy: `@Lazy()` / `LazyModuleLoader`  | Lazy: units / `LazyModuleLoader`      |
| ------------------------------------ | ------------------------------------------ | ----------------------------------------- | ------------------------------------- | ------------------------------------- |
| plain `node dist`, `/ping` (no area) | equal (+20%, −11 to +27): 1,096 / 1,371 ms | +20% (+11 to +28): 1,095 / 1,371 ms       | +56% (+50 to +62): 249 / 564 ms       | +53% (+45 to +58): 262 / 564 ms       |
| plain `node dist`, rentals (luxon)   | +20% (+14 to +23): 1,107 / 1,381 ms        | +20% (+15 to +23): 1,106 / 1,381 ms       | +54% (+47 to +59): 255 / 557 ms       | +45% (+35 to +51): 304 / 557 ms       |
| plain `node dist`, billing (stripe)  | +21% (+15 to +27): 1,095 / 1,389 ms        | +21% (+13 to +27): 1,099 / 1,389 ms       | +48% (+42 to +58): 326 / 622 ms       | +42% (+38 to +48): 359 / 622 ms       |
| plain `node dist`, admin (exceljs)   | +20% (+15 to +26): 1,122 / 1,403 ms        | +17% (+12 to +24): 1,167 / 1,403 ms       | +32% (+26 to +37): 617 / 913 ms       | +28% (+21 to +33): 659 / 913 ms       |
| bundled, one file, `/ping` (no area) | equal (+11%, −9 to +16): 357 / 399 ms      | equal (+4%, −10 to +17): 382 / 399 ms     | equal (+1%, −16 to +16): 259 / 261 ms | equal (−2%, −21 to +14): 267 / 261 ms |
| bundled, one file, rentals (luxon)   | equal (−1%, −17 to +13): 394 / 389 ms      | equal (−1%, −17 to +12): 394 / 389 ms     | equal (−6%, −26 to +18): 284 / 266 ms | equal (−7%, −30 to +20): 285 / 266 ms |
| bundled, one file, billing (stripe)  | equal (+3%, −10 to +17): 377 / 389 ms      | equal (+3%, −20 to +16): 379 / 389 ms     | equal (−3%, −22 to +19): 275 / 269 ms | equal (−3%, −21 to +20): 277 / 269 ms |
| bundled, one file, admin (exceljs)   | equal (+2%, −16 to +12): 396 / 405 ms      | equal (−5%, −20 to +5): 425 / 405 ms      | equal (−2%, −25 to +13): 319 / 314 ms | equal (−1%, −21 to +13): 316 / 314 ms |

#### 1024 MB: the first minute, like with like

| Build, measure (Leyyo / NestJS; ms, MB)         | Eager: Leyyo / NestJS             | Eager: Leyyo warmed after listen / NestJS | Lazy: `@Lazy()` / `LazyModuleLoader` | Lazy: units / `LazyModuleLoader`    |
| ----------------------------------------------- | --------------------------------- | ----------------------------------------- | ------------------------------------ | ----------------------------------- |
| plain `node dist`, the waking request (rentals) | +16% (+11 to +33): 1224 / 1455    | +24% (+11 to +32): 1103 / 1455            | +51% (+49 to +60): 275 / 566         | +51% (+47 to +57): 277 / 566        |
| plain `node dist`, time answering at 1 s        | +16% (+11 to +33): 1224 / 1455    | +24% (+11 to +32): 1103 / 1455            | +43% (+41 to +51): 365 / 646         | +44% (+38 to +50): 364 / 646        |
| plain `node dist`, time answering at 10 s       | +14% (+10 to +31): 1297 / 1516    | +23% (+9 to +30): 1171 / 1516             | +40% (+37 to +47): 431 / 717         | +40% (+35 to +46): 432 / 717        |
| plain `node dist`, time answering at 30 s       | +12% (+9 to +28): 1444 / 1647     | +20% (+8 to +27): 1315 / 1647             | +34% (+30 to +40): 576 / 867         | +33% (+29 to +40): 581 / 867        |
| plain `node dist`, time answering at 60 s       | +10% (+7 to +24): 1658 / 1839     | +17% (+5 to +24): 1525 / 1839             | +28% (+24 to +34): 780 / 1089        | +27% (+23 to +34): 796 / 1089       |
| plain `node dist`, p50 at 60 s                  | −12% (−18 to −5): 0.70 / 0.63     | −13% (−25 to −8): 0.71 / 0.63             | equal (+5%, −3 to +8): 0.69 / 0.72   | equal (+5%, −6 to +10): 0.69 / 0.72 |
| plain `node dist`, p99 at 60 s                  | −8% (−34 to −4): 1.15 / 1.06      | equal (−1%, −29 to +6): 1.07 / 1.06       | equal (+11%, −5 to +24): 1.06 / 1.19 | +7% (+1 to +19): 1.10 / 1.19        |
| plain `node dist`, heap at 60 s                 | equal (+0%): 46.6 / 46.6          | −3%: 47.9 / 46.6                          | +0%: 23.9 / 24.0                     | −2%: 24.5 / 24.0                    |
| plain `node dist`, RSS at 1 s                   | +1% (+1 to +3): 151 / 153         | +2% (+1 to +3): 150 / 153                 | −5% (−6 to −3): 113 / 107            | −5% (−7 to −4): 112 / 107           |
| plain `node dist`, RSS at 60 s                  | −2% (−3 to −1): 165 / 161         | −4% (−5 to −2): 167 / 161                 | −12% (−13 to −10): 135 / 120         | −10% (−13 to −9): 133 / 120         |
| bundled, one file, the waking request (rentals) | equal (+5%, −5 to +11): 373 / 394 | equal (+4%, −10 to +12): 377 / 394        | equal (−6%, −12 to +10): 255 / 240   | equal (−5%, −10 to +12): 251 / 240  |
| bundled, one file, time answering at 1 s        | equal (+4%, −5 to +10): 382 / 399 | equal (+4%, −10 to +12): 384 / 399        | equal (−8%, −14 to +8): 272 / 252    | equal (−6%, −11 to +10): 267 / 252  |
| bundled, one file, time answering at 10 s       | equal (+1%, −7 to +8): 453 / 458  | equal (+1%, −12 to +10): 453 / 458        | equal (−6%, −13 to +5): 336 / 316    | equal (−6%, −10 to +6): 333 / 316   |
| bundled, one file, time answering at 30 s       | equal (−3%, −7 to +5): 600 / 583  | equal (−3%, −12 to +7): 600 / 583         | equal (−7%, −11 to +2): 483 / 453    | equal (−6%, −10 to +3): 478 / 453   |
| bundled, one file, time answering at 60 s       | equal (−6%, −9 to +3): 813 / 769  | equal (−5%, −13 to +4): 808 / 769         | equal (−6%, −10 to +2): 693 / 651    | equal (−6%, −9 to +2): 689 / 651    |
| bundled, one file, p50 at 60 s                  | −11% (−23 to −2): 0.70 / 0.63     | equal (−9%, −24 to −0): 0.69 / 0.63       | equal (−5%, −14 to +2): 0.69 / 0.66  | equal (−6%, −16 to +0): 0.70 / 0.66 |
| bundled, one file, p99 at 60 s                  | −12% (−24 to −5): 1.14 / 1.01     | equal (−11%, −23 to +3): 1.12 / 1.01      | equal (−5%, −22 to +6): 1.13 / 1.07  | −15% (−30 to −0): 1.24 / 1.07       |
| bundled, one file, heap at 60 s                 | −2%: 33.3 / 32.5                  | −6%: 34.6 / 32.5                          | −0%: 21.7 / 21.6                     | −1%: 21.8 / 21.6                    |
| bundled, one file, RSS at 1 s                   | equal (−1%, −2 to −0): 153 / 151  | −3% (−3 to −2): 155 / 151                 | −5% (−6 to −4): 127 / 121            | −8% (−9 to −8): 130 / 121           |
| bundled, one file, RSS at 60 s                  | equal (−3%, −6 to +1): 165 / 160  | equal (−2%, −7 to +1): 164 / 160          | −5% (−6 to −3): 145 / 138            | −6% (−7 to −5): 146 / 138           |

- **The comparison holds.** Plain `node dist`, eager Leyyo answers its first request 18 % to 21 %
  sooner than eager NestJS, and `@Lazy()` or units 29 % to 55 % sooner than `LazyModuleLoader`;
  bundled into one file the two sides are equal, as on 2026-12-11.
- **Both sides are about a tenth slower than on 2026-12-11** (eager `/ping` at 512 MB: Leyyo
  1,138 ms against 1,039 ms, NestJS 1,394 ms against 1,243 ms): the machine of the run, not the
  versions; the ratios stayed.
- **Where NestJS is ahead in this run (512 MB).** Over the first minute Leyyo holds 4 % to 5 % more
  RSS at 60 s on every row (135 MB against 130 MB eager, 106 MB against 102 MB lazy); eager plain
  Leyyo answers its p99 at 60 s 18 % slower (1.24 ms against 1.05 ms); bundled, the time answering
  at 30 s is 7 % longer on the eager row (641 ms against 599 ms) and 8 % on the `@Lazy()` row (492 ms
  against 454 ms).

### One vCPU, 512 MB, on core 2.0.279

The 512 MB container run again on the next versions: `@leyyo/core` 2.0.279, `@leyyo/server`
2.0.145 and `@leyyo/server-node` 2.0.41; NestJS 12.6.3 on Express; Node.js 24.22.1 (`node:24.22.1`,
linux arm64). From 11:07 to 13:03 local time on 2026-12-24 (6,942 s). The results file is
`results/first-minute-2026-12-24-linux-1cpu-512m.json`.

- **The machine was less quiet than in the run before.** The load average was 4.1 at the start and
  rose near the end, to 12.2 a minute before the run ended. Nothing else was measured on the machine.
- **The single runs lie further apart.** Leyyo's plain eager `/ping` lies at 811 to 1,216 ms, where
  the run on 2.0.277 had 1,103 to 1,273 ms. More of the cells below are "equal" for that reason
  alone.
- **Both sides are about a quarter faster than on 2.0.277** (plain eager `/ping`: Leyyo 857 ms
  against 1,138 ms, NestJS 1,021 ms against 1,394 ms). This is the machine, not the versions; read the
  ratios, not the times.

#### 512 MB: the waking request, like with like

| Build, first request                 | Eager: Leyyo / NestJS                    | Eager: Leyyo warmed after listen / NestJS | Lazy: `@Lazy()` / `LazyModuleLoader`   | Lazy: units / `LazyModuleLoader`       |
| ------------------------------------ | ---------------------------------------- | ----------------------------------------- | -------------------------------------- | -------------------------------------- |
| plain `node dist`, `/ping` (no area) | equal (+16%, −26 to +30): 857 / 1,021 ms | equal (+17%, −2 to +31): 850 / 1,021 ms   | +52% (+23 to +63): 209 / 430 ms        | +51% (+23 to +58): 213 / 430 ms        |
| plain `node dist`, rentals (luxon)   | +17% (+3 to +34): 836 / 1,005 ms         | equal (+16%, −6 to +33): 841 / 1,005 ms   | +45% (+29 to +60): 217 / 397 ms        | +37% (+26 to +58): 251 / 397 ms        |
| plain `node dist`, billing (stripe)  | equal (+17%, −4 to +36): 825 / 997 ms    | equal (+17%, −6 to +36): 825 / 997 ms     | +42% (+31 to +60): 259 / 444 ms        | +37% (+28 to +58): 280 / 444 ms        |
| plain `node dist`, admin (exceljs)   | equal (+18%, −4 to +33): 846 / 1,028 ms  | equal (+15%, −10 to +29): 877 / 1,028 ms  | +29% (+13 to +47): 461 / 647 ms        | equal (+26%, −0 to +43): 478 / 647 ms  |
| bundled, one file, `/ping` (no area) | equal (+11%, −11 to +38): 355 / 398 ms   | equal (+4%, −23 to +36): 381 / 398 ms     | equal (−4%, −30 to +36): 239 / 229 ms  | equal (−1%, −29 to +33): 230 / 229 ms  |
| bundled, one file, rentals (luxon)   | equal (−0%, −30 to +47): 377 / 376 ms    | equal (−1%, −19 to +47): 381 / 376 ms     | equal (−0%, −57 to +28): 233 / 232 ms  | equal (−15%, −33 to +27): 267 / 232 ms |
| bundled, one file, billing (stripe)  | equal (+3%, −43 to +42): 367 / 377 ms    | equal (+2%, −21 to +41): 368 / 377 ms     | equal (−10%, −26 to +25): 255 / 231 ms | equal (+1%, −44 to +28): 229 / 231 ms  |
| bundled, one file, admin (exceljs)   | equal (+4%, −17 to +42): 386 / 400 ms    | equal (−4%, −44 to +31): 416 / 400 ms     | equal (−2%, −37 to +30): 288 / 283 ms  | equal (−5%, −58 to +22): 296 / 283 ms  |

#### 512 MB: the first minute, like with like

| Build, measure (Leyyo / NestJS; ms, MB)         | Eager: Leyyo / NestJS                 | Eager: Leyyo warmed after listen / NestJS | Lazy: `@Lazy()` / `LazyModuleLoader`   | Lazy: units / `LazyModuleLoader`       |
| ----------------------------------------------- | ------------------------------------- | ----------------------------------------- | -------------------------------------- | -------------------------------------- |
| plain `node dist`, the waking request (rentals) | equal (−1%, −23 to +27): 1081 / 1074  | +20% (+4 to +28): 865 / 1074              | +54% (+48 to +56): 205 / 449           | +45% (+39 to +52): 249 / 449           |
| plain `node dist`, time answering at 1 s        | equal (−1%, −23 to +27): 1081 / 1074  | +19% (+4 to +28): 866 / 1074              | +46% (+40 to +50): 276 / 514           | +38% (+32 to +48): 317 / 514           |
| plain `node dist`, time answering at 10 s       | equal (−1%, −24 to +26): 1140 / 1124  | +19% (+4 to +28): 906 / 1124              | +44% (+39 to +46): 318 / 563           | +37% (+28 to +46): 355 / 563           |
| plain `node dist`, time answering at 30 s       | equal (−4%, −25 to +25): 1244 / 1198  | +18% (+3 to +26): 986 / 1198              | +39% (+34 to +44): 399 / 649           | +33% (+18 to +42): 434 / 649           |
| plain `node dist`, time answering at 60 s       | equal (−5%, −26 to +22): 1360 / 1295  | +14% (+1 to +24): 1117 / 1295             | +34% (+26 to +41): 520 / 794           | +28% (+9 to +38): 575 / 794            |
| plain `node dist`, p50 at 60 s                  | equal (−28%, −51 to +15): 0.41 / 0.32 | equal (−9%, −28 to +17): 0.35 / 0.32      | equal (+7%, −18 to +40): 0.35 / 0.38   | equal (+4%, −63 to +38): 0.36 / 0.38   |
| plain `node dist`, p99 at 60 s                  | −15% (−77 to −1): 1.24 / 1.08         | equal (−18%, −42 to +5): 1.27 / 1.08      | equal (+21%, −143 to +57): 1.15 / 1.45 | equal (+12%, −34 to +47): 1.27 / 1.45  |
| plain `node dist`, heap at 60 s                 | equal (+0%): 45.1 / 45.1              | −3%: 46.5 / 45.1                          | +1%: 23.7 / 23.9                       | −2%: 24.3 / 23.9                       |
| plain `node dist`, RSS at 1 s                   | equal (+3%, −0 to +4): 122 / 125      | equal (−2%, −3 to −0): 128 / 125          | equal (+1%, −1 to +2): 93 / 94         | equal (−1%, −3 to +1): 95 / 94         |
| plain `node dist`, RSS at 60 s                  | −3% (−6 to −0): 137 / 133             | −5% (−9 to −3): 140 / 133                 | −5% (−8 to −3): 108 / 103              | −6% (−14 to −5): 109 / 103             |
| bundled, one file, the waking request (rentals) | equal (+2%, −13 to +28): 358 / 365    | equal (+1%, −32 to +30): 361 / 365        | equal (−5%, −21 to +17): 231 / 221     | equal (−3%, −14 to +17): 227 / 221     |
| bundled, one file, time answering at 1 s        | equal (+1%, −14 to +27): 364 / 368    | equal (+1%, −33 to +30): 365 / 368        | equal (−5%, −24 to +15): 244 / 231     | equal (−4%, −15 to +16): 241 / 231     |
| bundled, one file, time answering at 10 s       | equal (+2%, −6 to +32): 415 / 422     | equal (+5%, −29 to +35): 402 / 422        | equal (−8%, −38 to +15): 294 / 273     | equal (−6%, −19 to +16): 291 / 273     |
| bundled, one file, time answering at 30 s       | equal (+2%, −11 to +33): 500 / 510    | equal (+5%, −39 to +35): 484 / 510        | equal (−10%, −53 to +13): 385 / 351    | equal (−6%, −77 to +14): 373 / 351     |
| bundled, one file, time answering at 60 s       | equal (+1%, −16 to +30): 638 / 647    | equal (+4%, −51 to +30): 618 / 647        | equal (−0%, −65 to +19): 484 / 484     | equal (−3%, −109 to +20): 498 / 484    |
| bundled, one file, p50 at 60 s                  | equal (−11%, −78 to +34): 0.38 / 0.35 | equal (−3%, −155 to +36): 0.36 / 0.35     | equal (+15%, −135 to +36): 0.33 / 0.39 | equal (+11%, −209 to +37): 0.35 / 0.39 |
| bundled, one file, p99 at 60 s                  | equal (+29%, −6 to +46): 1.16 / 1.64  | equal (+26%, −10 to +36): 1.22 / 1.64     | equal (−5%, −56 to +25): 1.18 / 1.12   | equal (−16%, −229 to +17): 1.29 / 1.12 |
| bundled, one file, heap at 60 s                 | −3%: 33.2 / 32.3                      | −7%: 34.6 / 32.3                          | equal (−0%): 21.7 / 21.7               | −1%: 21.8 / 21.7                       |
| bundled, one file, RSS at 1 s                   | equal (−0%, −1 to +0): 145 / 144      | −3% (−4 to −2): 148 / 144                 | equal (+1%, −3 to +2): 121 / 122       | −1% (−5 to −1): 123 / 122              |
| bundled, one file, RSS at 60 s                  | −7% (−8 to −2): 161 / 151             | −4% (−5 to −2): 157 / 151                 | equal (−1%, −2 to +0): 134 / 132       | −5% (−5 to −4): 138 / 132              |

- **The waking request.** Plain `node dist`, `@Lazy()` answers first 29 % to 52 % sooner than
  `LazyModuleLoader` on all four, units 37 % to 51 % on three (admin equal, +26 %). Eager Leyyo's
  medians are 16 % to 18 % lower than NestJS's in all four, but only rentals has ranges apart
  (+17 %). Bundled, the two sides are equal, as before.
- **Over the minute, plain.** The lazy rows keep their lead (time answering at 60 s 520 ms against
  794 ms, +34 %); Leyyo warmed after listen +14 %; eager Leyyo is equal (1,360 ms against 1,295 ms).
  Bundled, every time row is equal.
- **Where NestJS is ahead.** RSS at 60 s, plain: 3 % to 6 % more on Leyyo on all four rows (137 MB
  against 133 MB eager, 108 MB against 103 MB lazy). Bundled: 4 % to 7 % more on three rows, equal
  on `@Lazy()`. The p99 at 60 s of the plain eager row is 15 % slower on Leyyo (1.24 ms against
  1.08 ms), as in the run before (1.24 against 1.05); every other p99 is equal. The heap after
  `gc()` is equal or within 3 % (45.1 MB both, eager plain), so the extra RSS lies outside the JS
  heap (server-562).

### Again on the developer machine, core 2.0.319 (2026-12-27)

The whole command again from 18:18 to 19:47 local time (5,369 s), at a load average of 2.92 at
the start, alone: `@leyyo/core` 2.0.319, `@leyyo/server` 2.0.168, NestJS 12.7.6 on Express,
Node.js 24.22.1. The results file is `results/first-minute-2026-12-27.json`. Leyyo's `/ping` now
answers 503 until the server is warm (the startup probe of lazy-curve); the command asks again
2 ms later, as it does on a refused connection.

- **The first calls of the eager rows are equal now.** The p99 of the requests of the first
  second, plain `node dist`, is 2.77 ms on Leyyo against 2.96 on NestJS, and 2.83 against 2.99
  bundled; on 2026-12-12 the first call of an area took 8.5 to 12.1 ms against 1.6 to 3.0. The
  server's warm-up builds Node.js's date formatting before the first request (server 2.0.168,
  the time-zone data NestJS loads with its logger), so warming after listen changes nothing any
  more: 394 against 395 ms answering at 1 s.
- **Eager, plain:** the waking request is equal to 15 % faster (378 to 413 ms against 436 to 448).
  Bundled, the eager rows are equal or up to 8 % faster (230 to 263 against 247 to 261 ms).
- **Lazy, plain:** `@Lazy()` wakes 16 to 28 % faster than `LazyModuleLoader` (137 to 233 ms
  against 191 to 279) and answers at 1 s in 221 against 273 ms.
- **Lazy, bundled, NestJS is a little ahead:** the waking request on rentals 195 against 186 ms
  (5 %), answering at 1 s 226 against 214 ms; the other areas are equal (181 to 210 against 172
  to 199 ms). Bundling still costs `@Lazy()` 32 % on `/ping` (137 to 181 ms) while it saves
  `LazyModuleLoader` 10 % (191 to 172).
- **Memory at 60 s:** the plain eager row holds 216 MB against 196 (10 % more), the lazy row 153
  against 143; bundled the lazy rows are equal (168 against 167 MB) and the eager row 205 against 189. The heaps are within 3 % plain and 8 % bundled.

### One vCPU, 512 MB, on core 2.0.319 (2026-12-27)

The 512 MB container again, only the rows the open questions were about (eager and `@Lazy()` /
`LazyModuleLoader`, plain and bundled), from 19:48 to 20:50 local time (3,733 s) at a load average
of 3.04 at the start: `--rows leyyo-eager,nest-eager,leyyo-lazy,nest-lazy --builds plain,bundled`.
The results file is `results/first-minute-2026-12-27-linux-1cpu-512m.json`.

- **The eager first calls are equal on one vCPU too.** The p99 of the first second, bundled, is
  4.00 ms on Leyyo against 4.23 on NestJS; on 2026-12-24 a first call took 4.5 to 17.1 ms against
  1.2 to 3.9. Plain, NestJS answers one request in the first second (it wakes at 960 ms), so there
  is no p99 to set against Leyyo's 2.05 ms.
- **Plain, Leyyo wakes earlier:** eager 739 to 817 ms against 876 to 911 (equal within the
  ranges), `@Lazy()` 207 to 431 ms against 356 to 559 for `LazyModuleLoader` (23 to 46 %).
- **Bundled, the lazy rows are equal within the ranges with NestJS in front:** the waking request
  on rentals 252 against 223 ms, answering at 1 s 290 against 254; `/ping` 226 against 227. The
  same small lead as on the developer machine (195 against 186 ms).
- **Memory at 60 s:** plain eager 139 against 135 MB, lazy 111 against 104; bundled eager 159
  against 150, lazy 134 against 132.

### What the numbers say

Each sentence is a row of the tables of "On the developer machine"; the two runs on one vCPU are
read in their own section, "What the one-vCPU runs say" above. "Lower by" is in the unit of the table; the percentages
are the tables' own, (Nest − Leyyo) / Nest of the medians. "Equal" is the rule of "Method": the
ranges of the two rows overlap; where the medians still differ, the sentence says by how much and on
which side, and where one run makes the overlap, it says that too.

- **The waking request, plain `node dist`: Leyyo is ahead in all twelve comparisons.** Eager against
  eager: 351 to 361 ms against 409 to 422 ms, 58 to 61 ms (14 to 15%) less; the ranges lie apart in
  all four, by 1 ms on admin (352–413 against 414–438 ms) and 3 ms on rentals. `@Lazy()` against
  `LazyModuleLoader`: `/ping` (125 against 182 ms; 57 ms, 32%), rentals (133 against 186 ms; 53 ms,
  29%), billing (154 against 206 ms; 52 ms, 25%) and admin (218 against 262 ms; 44 ms, 17%). Units
  against `LazyModuleLoader`: `/ping` (134 against 182 ms; 48 ms, 27%), rentals (139 against 186 ms;
  47 ms, 25%), billing (161 against 206 ms; 45 ms, 22%) and admin (225 against 262 ms; 37 ms, 14%).
- **The waking request, bundled: Leyyo's eager row is ahead on admin and equal on the other three;
  the lazy rows are equal in all eight comparisons.** Eager: Leyyo's medians are 17 to 20 ms (7 to
  8%) lower in all four (220 to 231 ms against 239 to 251 ms); the ranges lie 10 ms apart on admin
  and overlap on `/ping`, rentals and billing. Lazy: NestJS's medians are lower in all eight
  comparisons, by 2 to 7 ms against `@Lazy()` (169 to 200 ms against 167 to 193 ms) and by 2 to 6 ms
  against units (169 to 199 ms); the ranges overlap in every cell, so neither is ahead.
- **What bundling does to a row.** Leyyo's eager row gains 129 to 138 ms (36 to 38%) and NestJS's
  eager row 170 to 174 ms (40 to 42%), the ranges apart on all four first requests on both sides.
  NestJS's lazy row gains on three, the ranges apart: 15 ms on `/ping` (8%), 36 ms on billing (17%)
  and 69 ms on admin (26%); on rentals it gains 17 ms inside overlapping ranges. Leyyo's `@Lazy()`
  row gets slower on two: 125 → 169 ms on `/ping` and 133 → 173 ms on rentals, the ranges apart; it is
  equal on billing (154 → 174 ms) and on admin (218 → 200 ms). Units: 134 → 169 ms on `/ping` and
  139 → 171 ms on rentals, the ranges apart; equal on billing (161 → 174 ms) and on admin (225 → 199
  ms). A bundle is read whole at the start, whatever the first request needs ("What each side
  writes"). So the fastest waking request of the run is Leyyo's `@Lazy()` row as plain files (125 ms
  on `/ping`), and bundling removes Leyyo's lead over NestJS on the lazy rows: 17 to 32% plain for
  `@Lazy()`, NestJS's medians 2 to 7 ms lower when bundled.
- **Memory after the waking request** (medians; the command prints no range here). Plain: Leyyo's
  heap is 0.7 to 2.0 MB lower in every cell and it has loaded fewer modules (149 against 866 on
  `/ping` lazy, 1,923 against 2,579 eager); the RSS of the eager rows is 4 MB lower on Leyyo (176 to
  180 MB against 180 to 184 MB); the RSS of the lazy rows is within 2 MB of each other on `/ping`,
  rentals and billing on `@Lazy()` (108 to 116 MB against 107 to 118 MB) and 9 MB lower on Leyyo on
  admin (128 against 137 MB); units is 2 to 4 MB above NestJS on `/ping`, rentals and billing and 5
  MB below on admin. Bundled: Leyyo's heap is 0 to 1.3 MB lower; the RSS of the eager rows is 8 to
  11 MB lower on NestJS (171 to 179 MB against 182 to 187 MB); `@Lazy()` is within 2 MB of NestJS's
  lazy row (143 to 151 MB against 142 to 151 MB) and units 3 to 8 MB above it (148 to 154 MB). On
  both sides a lazy row has a higher RSS bundled than plain (`/ping`: Leyyo 108 → 143 MB, NestJS 107
  → 143 MB).
- **The first minute, plain: Leyyo is ahead at 1 s on all three rows, equal from 10 s on.** At 1 s:
  400 against 449 ms eager (+11%), 220 and 228 against 275 ms lazy (+20%, +17%), the ranges apart.
  At 10 s: 585 against 575 ms eager, 362 and 383 against 419 ms lazy; at 30 s: 903 against 826 ms
  eager, 674 and 695 against 736 ms lazy; at 60 s: 1,333 against 1,201 ms eager (NestJS's median 132
  ms, 11%, lower) and 1,106 and 1,123 against 1,157 ms lazy (Leyyo's medians 51 and 34 ms, 4% and
  3%, lower), equal at every point from 10 s on, inside ranges 400 to 607 ms wide at 60 s. The waking
  request of these minutes (rentals): eager ahead (376 against 438 ms; 62 ms, 14%), `@Lazy()` ahead
  (152 against 207 ms; 55 ms, 26%) and units ahead (159 against 207 ms; 48 ms, 23%).
- **The first minute, bundled: equal at every point but one, NestJS's medians lower from 10 s on on
  the eager rows.** Time answering at 1 s: 264 against 269 ms eager (Leyyo's median 5 ms lower),
  227 and 225 against 217 ms lazy; NestJS is ahead against `@Lazy()` there (−5%, the ranges
  225–229 against 215–224 ms, 1 ms apart) and equal against units (range ending at −0). At 10 s
  NestJS's medians are 22 to 27 ms lower (418 against 396 ms eager; 381 and 379 against 354 ms
  lazy); at 30 s 70 ms lower on the eager rows and level on the lazy ones (689 and 687 against 685
  ms); at 60 s 122 ms (12%) lower on the eager rows (1,171 against 1,049 ms), while Leyyo's lazy
  medians are 34 and 22 ms lower (1,113 and 1,125 against 1,147 ms). The waking request of these
  runs: eager ahead (241 against 255 ms, +5%, the ranges 240–246 against 254–267 ms), lazy equal
  (190 and 190 against 189 ms).
- **A request after the first: equal in all six comparisons; NestJS's median is lower in four, by
  0.02 to 0.30 ms, and Leyyo's in two, by 0.05 and 0.09 ms.** p50 at 60 s, plain: 1.50 against 1.20
  ms eager, 1.45 and 1.48 against 1.43 ms lazy; bundled: 1.46 against 1.27 ms eager, 1.43 and 1.47
  against 1.52 ms lazy. The ranges overlap in every comparison. It is a route that answers in one to
  two milliseconds, timed by a client on the same machine, and its level follows the round of the
  run on both sides ("On the developer machine"), so the size of the difference is not settled by
  this run. p99 at 60 s: equal in all six; NestJS's median is lower in five, by 0.08 to 0.77 ms
  (eager 3.26 against 2.49 ms plain and 2.98 against 2.42 ms bundled; lazy 3.03 and 2.86 against 2.66
  ms plain, 3.27 against 3.19 ms bundled), and Leyyo's units median lower in one (2.76 against 3.19
  ms bundled).
- **The first call of an area.** On the lazy rows the p99 at 1 s holds it. Plain it is equal: 47.5
  ms (`@Lazy()`) and 48.9 ms (units) against 51.8 ms; the first call of billing, which loads stripe,
  took 50.0 to 57.1 ms in the ten Leyyo minutes and 50.3 to 57.6 ms in the five of NestJS (the
  results file). Bundled NestJS is ahead: 17.1 and 17.1 ms against 14.0 ms (16.1–19.8 against
  12.5–15.3 ms, the ranges apart by 0.8 ms on `@Lazy()` and 0.6 ms on units), the first call of
  billing 16.7 to 20.8 ms against 13.1 to 16.1 ms. On the eager rows nothing is left to load; there
  the first call of billing took 8.5 to 12.1 ms on Leyyo (median 9.5 ms) against 1.6 to 3.0 ms on
  NestJS (median 2.4 ms) plain, and 8.4 to 10.9 ms (8.7 ms) against 1.9 to 3.0 ms (2.4 ms) bundled,
  the ranges apart in both builds (the results file); the slowest request of the first second, the
  p99 at 1 s of the eager rows, is 9.18 ms (8.32–11.68) against 2.69 ms (2.35–3.10) plain and 8.39
  ms (8.21–10.42) against 2.80 ms (2.56–3.20) bundled, the ranges apart.
- **Memory over the minute.** Heap at 60 s (two runs): plain 0.8 to 1.4 MB lower on Leyyo (46.5
  against 47.9 MB eager, 23.0 and 23.6 against 24.4 MB lazy); bundled 0.3 MB lower on NestJS eager
  (32.4 against 32.7 MB) and 0.4 to 0.5 MB lower on Leyyo lazy. RSS, plain: at 1 s equal eager (176
  against 180 MB, the range ending at +0) and 5 and 7 MB lower on Leyyo on the lazy rows (118 and 116
  against 123 MB, the ranges apart); at 60 s 13 MB lower on NestJS eager (195 against 208 MB;
  195–197 against 207–212, the ranges apart) and equal lazy (141 and 141 against 143 MB). RSS,
  bundled: at 1 s 7 MB lower on NestJS eager (177 against 184 MB) and 6 MB lower on NestJS against
  units (145 against 151 MB), the ranges apart, and equal against `@Lazy()` (145 against 147 MB); at
  60 s 25 MB lower on NestJS eager (184 against 209 MB; 179–192 against 205–211) and equal lazy (166
  against 165 and 171 MB). By the medians the RSS grows over the minute on every row, by 18 to 32 MB
  on Leyyo and by 7 to 21 MB on NestJS; the largest value in the tables is 212 MB.
- **Requests answered**: 596 to 599 of the 600 a minute could hold; the difference between the rows
  is the length of the waking request, after which the traffic starts.
- **Against the run of 2026-12-10** (`@leyyo/core` 2.0.180, `@leyyo/server` 2.0.87, a load average
  of 6.5 to 5.2 from other programs; the NestJS rows ran on the same packages both times, so what
  they moved by is what a second run on a quieter machine moves by). Between the two runs, as
  Leyyo's developer reports, `@leyyo/core` 2.0.212 to 2.0.214 cut the garbage a request leaves
  behind. What the two runs show: every time moved down on both sides. The plain waking request:
  Leyyo's eager row 385–395 → 351–361 ms, NestJS's 448–463 → 409–422 ms; `@Lazy()` 134–233 →
  125–218 ms, NestJS's lazy row 201–286 → 182–262 ms; the lead stays 13 to 15% eager and 17 to 32%
  `@Lazy()`. The bundled eager row is ahead on one first request where it was on three, its lead
  the same size (13 to 20 ms then, 17 to 20 ms now). The p50 at 60 s fell on Leyyo's six rows by 0.21
  to 0.51 ms (eager 1.71 → 1.50 ms plain and 1.85 → 1.46 ms bundled; `@Lazy()` 1.96 → 1.45 and 1.88 →
  1.43 ms; units 1.97 → 1.48 and 1.86 → 1.47 ms) and moved by −0.54 to +0.19 ms on NestJS's four
  (1.27 → 1.20, 1.97 → 1.43, 1.08 → 1.27 and 1.33 → 1.52 ms); NestJS's median was lower in four of
  six then, by 0.44 to 0.77 ms, and is lower in four now, by 0.02 to 0.30 ms, with Leyyo's lower in
  the two bundled lazy comparisons. The p99 at 60 s: NestJS ahead in three of six then (2.88 against
  4.24 ms bundled eager; 3.68 against 4.47 and 3.64 against 4.39 ms on `@Lazy()`), equal in all six
  now (2.42 against 2.98 ms, 2.66 against 3.03 ms, 3.19 against 3.27 ms). The time answering at 60 s
  from a bundle: NestJS's medians were 260 to 417 ms lower then; now 122 ms lower on the eager rows
  and 22 to 34 ms higher on the lazy rows. Plain at 1 s Leyyo is ahead on all three rows where it
  was on `@Lazy()` only. Since the machine was quieter too (NestJS's own p50 and time answering
  moved by as much on some rows), the two runs do not separate the change in Leyyo from the machine;
  what they show is that Leyyo's later requests came closer to NestJS's on every row. What did not
  move: the first call of an area on the eager rows (6.8 → 9.5 ms plain on Leyyo against 1.8 → 2.4
  ms) and the RSS of the eager rows from a bundle (NestJS 18 MB lower at 60 s then, 25 MB now); the
  RSS of the plain eager rows at 60 s, equal then by one NestJS minute, is NestJS ahead now (195
  against 208 MB). The heaps are within 1.0 MB of the run before.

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
  by default; Leyyo needs `keepNames: true`. Since `@leyyo/build` 2.0.76 a Leyyo bundle without it
  fails its build step, naming the classes and the fix; up to 2.0.75 the lazy rows built, started
  and answered every area with 500 (nvl-t865, nvl-t866).
- **NestJS ahead: lines of application code.** 514 lines eager and 614 lazy, against 659, 660
  and 722 on Leyyo; the lazy row has more files (63 against 43).
- **Leyyo ahead: a missing banner fails the build** (`leyyo-build assets`, since `@leyyo/build`
  2.0.75), naming the banner; NestJS stops at its start with a message that names the wrong cause
  (nvl-t868).
- **Leyyo ahead** on what is not time: no `external` list to keep (nvl-t867), 4 log lines up to
  the first answer against 45 and 65 (nvl-t858), a bundle script of 26 lines against 36, and
  bundles 1.1 to 1.5 MB smaller.
- **Equal, timed (developer machine, 2026-12-12, `@leyyo/core` 2.0.216):** the waking request from
  a bundle on the lazy rows, in all eight comparisons (NestJS's medians 2 to 7 ms lower), and of the
  eager rows on `/ping`, rentals and billing (Leyyo's medians 17 to 20 ms lower); the time answering
  from 10 s on, plain and bundled, in all 18 comparisons, and at 1 s from a bundle on the eager row
  and units; the p50 and the p99 at 60 s in all six comparisons each; the first call of an area on
  the plain lazy rows; the RSS at 60 s on the lazy rows, and at 1 s on the plain eager rows and
  against the bundled `@Lazy()` row.
- **NestJS ahead: the first call of an area on the eager row.** The first call of billing took 1.6
  to 3.0 ms (median 2.4 ms) against 8.5 to 12.1 ms (median 9.5 ms) as plain files and 1.9 to 3.0 ms
  (2.4 ms) against 8.4 to 10.9 ms (8.7 ms) from a bundle, the ranges apart; the slowest request of
  the first second 2.69 against 9.18 ms plain and 2.80 against 8.39 ms bundled, the ranges apart.
  The cost is moved, not added: the eager rows load every module at the start, but Leyyo still
  creates an injectable at its first use unless it is marked `eager`, while NestJS creates every
  provider at bootstrap. Most of the first billing call is `new Stripe()` in `BillingService`. With
  only that service marked `@Injectable({ eager: true })`, the first billing call was 3.7 to 6.2 ms,
  level with NestJS's 3.0 to 4.2 ms (measured by Leyyo's developer on a copy of the build, three
  runs each, not by the command); the sample keeps Leyyo's default, so this row shows where a
  default Leyyo application pays for its first object. Since `@leyyo/server` 2.0.108 the server can
  create them right after it listens instead (`SERVER_SHOULD_WARM_UP=true`); the row
  `leyyo-eager-warm` measures it, see "Warmed after listen" below.
- **NestJS ahead: the first call of an area on a lazy row from a bundle.** The p99 at 1 s, which
  holds it, is 14.0 ms against 17.1 ms on both of Leyyo's lazy rows (12.5–15.3 against 16.1–19.8
  ms), the first call of billing 13.1 to 16.1 ms against 16.7 to 20.8 ms. As plain files it is equal.
- **NestJS ahead: the time answering at 1 s against the bundled `@Lazy()` row**: 217 against 227 ms
  (−5%; 215–224 against 225–229 ms). Equal against units (225 ms, the range ending at −0) and on the
  eager rows.
- **NestJS ahead: the RSS of the eager row.** From a bundle 7 MB at 1 s (177 against 184 MB) and 25
  MB at 60 s (184 against 209 MB), and 8 to 11 MB after the waking request (medians); as plain files
  13 MB at 60 s (195 against 208 MB), the ranges apart, where Leyyo's eager row is 4 MB lower after
  the waking request. Against units from a bundle 6 MB at 1 s (145 against 151 MB, ranges apart).
- **NestJS ahead: what bundling does to a lazy row.** Leyyo's `@Lazy()` row wakes 44 and 40 ms later
  from a bundle on `/ping` and rentals, and units 35 and 32 ms later (ranges apart in all four); on
  billing and admin both are equal. NestJS's lazy row gains 15 to 69 ms on `/ping`, billing and
  admin (ranges apart) and 17 ms on rentals (ranges overlapping).
- **NestJS's medians lower, inside overlapping ranges:** the time answering from 10 s on against the
  eager row, plain and bundled (at 60 s 132 ms, 11%, plain and 122 ms, 12%, bundled), and against
  both lazy rows from a bundle at 10 s (25 to 27 ms); the p50 at 60 s in four of six comparisons
  (0.02 to 0.30 ms); the p99 at 60 s in five of six (0.08 to 0.77 ms); the waking request of the
  lazy rows from a bundle (2 to 7 ms).
- **Leyyo ahead, timed:** the waking request as plain `node dist` in all twelve comparisons (58 to
  61 ms eager, 44 to 57 ms `@Lazy()`, 37 to 48 ms units); the waking request of the eager row from a
  bundle on admin (231 against 251 ms, the ranges 10 ms apart); the waking request of the minute
  part on all three plain rows (376, 152 and 159 against 438 and 207 ms) and on the bundled eager row
  (241 against 255 ms); the time answering at 1 s as plain files on all three rows (400 against 449
  ms eager, 220 and 228 against 275 ms lazy); the heap as plain files (0.7 to 2.0 MB after the
  waking request, 0.8 to 1.4 MB at 60 s); the RSS of the plain lazy rows at 1 s (5 and 7 MB).
- **Leyyo's medians lower, inside overlapping ranges:** the time answering at 60 s on the lazy rows,
  plain (34 and 51 ms) and bundled (22 and 34 ms); the p50 at 60 s on both bundled lazy rows (0.05
  and 0.09 ms).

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

From the run of 2026-12-12 on `@leyyo/core` 2.0.216 and `@leyyo/server` 2.0.105 (one run, alone,
a load average of 1.14 to 8.08 from its own processes; "What the numbers say" has the rows, and its
last point the run of 2026-12-10). None of the findings was looked into: the command measures from
outside and does not say where the time or the memory goes.

1. **A request after the first takes longer than on NestJS by the medians in four of six
   comparisons, and less in two.** p50 at 60 s 1.43 to 1.50 ms against 1.20 to 1.52 ms: 0.30 and
   0.19 ms more against the eager row, plain and bundled, 0.02 and 0.05 ms more on the plain lazy
   rows, 0.09 and 0.05 ms less on the bundled lazy rows; the ranges overlap in all six. The p99 at 60
   s is higher on Leyyo in five of six, by 0.08 to 0.77 ms, equal by the rule in all six. Against
   the run of 2026-12-10 (0.44 to 0.77 ms more in four, the p99 apart in three) the gap closed; the
   eager rows are where it is left. The level of both sides follows the round of the run by more than
   the difference (the last of the five rounds is the slowest minute of all ten rows), so the
   direction is a reading of this run and the size is not.
2. **On the eager rows Leyyo's median is behind in time answering from 10 s on**: at 60 s by 132 ms
   (11%) plain and by 122 ms (12%) bundled, equal by the rule at every point. It follows finding 1;
   on the lazy rows Leyyo's medians are lower at 60 s in both builds.
3. **From a bundle the lazy rows lose the first second.** NestJS is ahead against `@Lazy()` at 1 s
   (217 against 227 ms) and its medians are 25 to 27 ms lower at 10 s; the waking request of the
   lazy rows from a bundle is equal, NestJS's medians 2 to 7 ms lower.
4. **Bundling makes Leyyo's lazy rows wake later on a light first request**: `@Lazy()` 125 → 169 ms
   on `/ping` and 133 → 173 ms on rentals; units 134 → 169 ms and 139 → 171 ms; the ranges apart in
   all four (billing and admin equal). NestJS's lazy row gains 15 to 69 ms from its bundle on three
   of four.
5. **RSS.** After the waking request from a bundle NestJS's eager row is 8 to 11 MB lower and its
   lazy row 3 to 8 MB lower than units; `@Lazy()` is within 2 MB of it. Over the minute from a
   bundle NestJS's eager row is 7 MB lower at 1 s and 25 MB at 60 s, and its lazy row 6 MB lower
   than units at 1 s, the ranges apart; the lazy rows are equal at 60 s. As plain files Leyyo's
   eager row is 4 MB lower than NestJS's after the waking request and 13 MB higher at 60 s (208
   against 195 MB), the ranges apart. Over the minute Leyyo's RSS grows by 18 to 32 MB, NestJS's by
   7 to 21 MB (medians); the heap after a collection grows by 0.9 to 1.2 MB on Leyyo and by 0.7 to
   0.9 MB on NestJS, so most of that growth is outside the collected heap.
6. **The first call of an area.** On the eager row: 8.5 to 12.1 ms (median 9.5 ms) for the first
   call of billing as plain files against 1.6 to 3.0 ms (median 2.4 ms) on NestJS's eager row, and
   8.4 to 10.9 ms (8.7 ms) against 1.9 to 3.0 ms (2.4 ms) from a bundle, the ranges apart in both,
   with every module loaded at the start; on 2026-12-10 it was 3.5 to 13.5 ms (6.8 ms) and 3.3 to
   11.1 ms (5.2 ms). On the lazy rows from a bundle: 16.7 to 20.8 ms against 13.1 to 16.1 ms, the
   ranges apart; as plain files equal.
7. **A bundle without `keepNames`** answers every area of the lazy rows with 500 (nvl-t865, "What
   the suite asserts"); since `@leyyo/core` 2.0.304 the message names the renamed class and
   `keepNames`, and since `@leyyo/build` 2.0.76 `leyyo-build assets` refuses the bundle first. Not
   timed, listed here so the list is whole.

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
  versions were not measured on the host (the host's tables are on `@leyyo/core` 2.0.216, the container's on 2.0.184).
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
