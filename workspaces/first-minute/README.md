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
the run of 2026-12-10 took 4,497 s, 75 minutes, after the build. `--minute-runs 3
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
(eager), 10.1 MB (`@Lazy()`, with the jobs and the isolated controllers of its generated
records) and 9.8 MB (units); NestJS 10.9 MB (eager) and 11.4 MB (lazy, with
`@nestjs/microservices` and `@nestjs/websockets`, which `@nestjs/core` requires when they are
installed). No code splitting: the areas of a lazy row are in the one file, wrapped by esbuild so
that they run on their first import, but read at the start.

## Results

The tables below are printed by `commands/measure.cjs`; the suite does not assert them.

### On the developer machine

Measured on 2026-12-10 with `node workspaces/first-minute/commands/measure.cjs`, the whole command
in one run of 4,497 s (75 minutes). The versions of that day are in the first line below and in
the results file (`@leyyo/core` 2.0.168, `@leyyo/server` 2.0.78, `@leyyo/server-node` 2.0.23; the
suite was last run with the versions at the head of this page).

The conditions, as they were: the machine was not idle. Its load average was about 4 when the
command started and about 5 when it ended, on 16 CPUs, from other programs that were open beside
it. It is one run on one machine: 20 processes per cell for the waking request, 5 minutes per row
for the times of the first minute and 2 for its modules and heap. So the ranges say more than the
medians, and a comparison whose range ends at `+0`, `+1`, `−0` or `−1` is one run away from
"equal".

Node.js 24.22.1, darwin arm64, Apple M3 Max, 16 CPUs; `@leyyo/core` 2.0.168, `@leyyo/server` 2.0.78; `@nestjs/core` 12.6.3 on Express; esbuild 0.28.2; 20 fresh processes per cell for the waking request and 5 more for the memory; 5 minutes per row for the times and 2 more for the memory, 10 requests a second; median (min–max), a single value when every run gave the same.

#### The packages

| Row                          | Bundle                       | Size    |
| ---------------------------- | ---------------------------- | ------- |
| Leyyo, eager controllers     | `dist-bundle/eager-main.mjs` | 9.3 MB  |
| Leyyo, `@Lazy()` controllers | `dist-bundle/main.mjs`       | 10.1 MB |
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
| Leyyo, eager controllers     | 445 ms (427–477)  | 441 ms (419–483) | 442 ms (416–470) | 451 ms (429–490) |
| Leyyo, `@Lazy()` controllers | 154 ms (146–183)  | 162 ms (156–283) | 191 ms (183–283) | 271 ms (258–286) |
| Leyyo, units (`lazyEntry`)   | 166 ms (159–184)  | 174 ms (165–195) | 201 ms (190–234) | 281 ms (265–299) |
| NestJS, eager modules        | 521 ms (483–728)  | 518 ms (489–605) | 512 ms (487–544) | 524 ms (501–569) |
| NestJS, `LazyModuleLoader`   | 225 ms (209–239)  | 230 ms (221–247) | 254 ms (238–273) | 324 ms (311–347) |

#### After the waking request, plain `node dist`: memory

Modules loaded, area packages of the twenty, heap after a full collection, RSS from outside the process (medians).

| Row                          | `/ping` (no area)          | rentals (luxon)            | billing (stripe)           | admin (exceljs)            |
| ---------------------------- | -------------------------- | -------------------------- | -------------------------- | -------------------------- |
| Leyyo, eager controllers     | 1,917, 20, 43.8 MB, 189 MB | 1,917, 20, 43.9 MB, 190 MB | 1,917, 20, 44.1 MB, 190 MB | 1,917, 20, 44.5 MB, 196 MB |
| Leyyo, `@Lazy()` controllers | 143, 0, 16.1 MB, 110 MB    | 146, 1, 17.2 MB, 113 MB    | 364, 1, 19.5 MB, 121 MB    | 816, 1, 25.2 MB, 132 MB    |
| Leyyo, units (`lazyEntry`)   | 163, 0, 17.0 MB, 112 MB    | 165, 1, 17.9 MB, 114 MB    | 383, 1, 20.2 MB, 123 MB    | 835, 1, 25.9 MB, 133 MB    |
| NestJS, eager modules        | 2,579, 20, 46.9 MB, 186 MB | 2,579, 20, 46.9 MB, 186 MB | 2,579, 20, 46.9 MB, 186 MB | 2,579, 20, 47.6 MB, 190 MB |
| NestJS, `LazyModuleLoader`   | 866, 0, 19.2 MB, 111 MB    | 869, 1, 20.0 MB, 113 MB    | 1,087, 1, 22.4 MB, 123 MB  | 1,497, 1, 27.7 MB, 141 MB  |

#### The waking request, bundled, one file: spawn to the answer

| Row                          | `/ping` (no area) | rentals (luxon)  | billing (stripe) | admin (exceljs)  |
| ---------------------------- | ----------------- | ---------------- | ---------------- | ---------------- |
| Leyyo, eager controllers     | 269 ms (262–284)  | 272 ms (262–327) | 274 ms (261–299) | 284 ms (273–294) |
| Leyyo, `@Lazy()` controllers | 201 ms (194–210)  | 209 ms (199–253) | 210 ms (205–227) | 238 ms (231–262) |
| Leyyo, units (`lazyEntry`)   | 203 ms (195–208)  | 207 ms (199–228) | 209 ms (202–228) | 238 ms (230–252) |
| NestJS, eager modules        | 283 ms (274–295)  | 286 ms (277–310) | 284 ms (274–299) | 298 ms (288–352) |
| NestJS, `LazyModuleLoader`   | 194 ms (190–230)  | 198 ms (191–206) | 200 ms (191–224) | 227 ms (217–240) |

#### After the waking request, bundled, one file: memory

Heap after a full collection, RSS from outside the process (medians); a bundle is one file, so its module count says nothing.

| Row                          | `/ping` (no area) | rentals (luxon) | billing (stripe) | admin (exceljs) |
| ---------------------------- | ----------------- | --------------- | ---------------- | --------------- |
| Leyyo, eager controllers     | 30.6 MB, 193 MB   | 30.7 MB, 193 MB | 30.9 MB, 193 MB  | 31.3 MB, 196 MB |
| Leyyo, `@Lazy()` controllers | 17.8 MB, 150 MB   | 18.3 MB, 151 MB | 18.9 MB, 152 MB  | 22.5 MB, 158 MB |
| Leyyo, units (`lazyEntry`)   | 18.2 MB, 151 MB   | 18.5 MB, 152 MB | 19.2 MB, 153 MB  | 22.7 MB, 158 MB |
| NestJS, eager modules        | 31.4 MB, 176 MB   | 31.5 MB, 176 MB | 31.5 MB, 175 MB  | 32.1 MB, 183 MB |
| NestJS, `LazyModuleLoader`   | 19.5 MB, 146 MB   | 19.8 MB, 146 MB | 20.3 MB, 146 MB  | 23.1 MB, 155 MB |

#### The waking request, like with like

| Build, first request                 | Eager: Leyyo / NestJS                 | Lazy: `@Lazy()` / `LazyModuleLoader`   | Lazy: units / `LazyModuleLoader`      |
| ------------------------------------ | ------------------------------------- | -------------------------------------- | ------------------------------------- |
| plain `node dist`, `/ping` (no area) | +15% (+1 to +41): 445 / 521 ms        | +32% (+12 to +39): 154 / 225 ms        | +26% (+12 to +34): 166 / 225 ms       |
| plain `node dist`, rentals (luxon)   | +15% (+1 to +31): 441 / 518 ms        | equal (+30%, −28 to +37): 162 / 230 ms | +24% (+12 to +33): 174 / 230 ms       |
| plain `node dist`, billing (stripe)  | +14% (+3 to +24): 442 / 512 ms        | equal (+25%, −19 to +33): 191 / 254 ms | +21% (+1 to +30): 201 / 254 ms        |
| plain `node dist`, admin (exceljs)   | +14% (+2 to +25): 451 / 524 ms        | +16% (+8 to +26): 271 / 324 ms         | +13% (+4 to +24): 281 / 324 ms        |
| bundled, one file, `/ping` (no area) | equal (+5%, −4 to +11): 269 / 283 ms  | equal (−4%, −11 to +16): 201 / 194 ms  | equal (−4%, −10 to +15): 203 / 194 ms |
| bundled, one file, rentals (luxon)   | equal (+5%, −18 to +15): 272 / 286 ms | equal (−6%, −33 to +3): 209 / 198 ms   | equal (−4%, −20 to +3): 207 / 198 ms  |
| bundled, one file, billing (stripe)  | equal (+4%, −9 to +12): 274 / 284 ms  | equal (−5%, −19 to +9): 210 / 200 ms   | equal (−5%, −19 to +10): 209 / 200 ms |
| bundled, one file, admin (exceljs)   | equal (+5%, −2 to +22): 284 / 298 ms  | equal (−5%, −21 to +3): 238 / 227 ms   | equal (−5%, −16 to +4): 238 / 227 ms  |

#### Plain against bundled, each row against itself

(plain − bundled) / plain of the medians, positive when the bundle is faster.

| Row                          | `/ping` (no area)                      | rentals (luxon)                        | billing (stripe)                      | admin (exceljs)                       |
| ---------------------------- | -------------------------------------- | -------------------------------------- | ------------------------------------- | ------------------------------------- |
| Leyyo, eager controllers     | +40% (+34 to +45): 445 → 269 ms        | +38% (+22 to +46): 441 → 272 ms        | +38% (+28 to +44): 442 → 274 ms       | +37% (+31 to +44): 451 → 284 ms       |
| Leyyo, `@Lazy()` controllers | −31% (−43 to −6): 154 → 201 ms         | equal (−29%, −62 to +30): 162 → 209 ms | equal (−9%, −24 to +28): 191 → 210 ms | equal (+12%, −1 to +19): 271 → 238 ms |
| Leyyo, units (`lazyEntry`)   | −22% (−31 to −6): 166 → 203 ms         | −19% (−38 to −2): 174 → 207 ms         | equal (−4%, −20 to +14): 201 → 209 ms | +15% (+5 to +23): 281 → 238 ms        |
| NestJS, eager modules        | +46% (+39 to +62): 521 → 283 ms        | +45% (+36 to +54): 518 → 286 ms        | +45% (+39 to +50): 512 → 284 ms       | +43% (+30 to +49): 524 → 298 ms       |
| NestJS, `LazyModuleLoader`   | equal (+14%, −10 to +21): 225 → 194 ms | +14% (+7 to +23): 230 → 198 ms         | +21% (+6 to +30): 254 → 200 ms        | +30% (+23 to +38): 324 → 227 ms       |

#### The first minute, plain `node dist`

| Row                          | After the spawn | Requests answered | Time answering, the waking request included | p50 of the later requests | p99                    | Modules, area packages | Heap after `gc()` | RSS              |
| ---------------------------- | --------------- | ----------------- | ------------------------------------------- | ------------------------- | ---------------------- | ---------------------- | ----------------- | ---------------- |
| Leyyo, eager controllers     | 1 s             | 2                 | 844 ms (465–871)                            | 1.71 ms (1.52–4.20)       | 1.71 ms (1.52–9.14)    | 1,917, 20              | 44.1 MB           | 191 MB (186–194) |
|                              | 10 s            | 92                | 1,012 ms (627–1,032)                        | 1.66 ms (1.54–1.75)       | 3.78 ms (3.63–5.02)    | 1,917, 20              | 44.9 MB           | 195 MB (192–197) |
|                              | 30 s            | 292               | 1,324 ms (944–1,363)                        | 1.55 ms (1.47–1.62)       | 3.64 ms (3.42–3.98)    | 1,917, 20              | 45.3 MB           | 197 MB (194–199) |
|                              | 60 s            | 592               | 1,777 ms (1,414–1,819)                      | 1.50 ms (1.38–1.53)       | 3.48 ms (3.42–3.67)    | 1,917, 20              | 45.6 MB           | 214 MB (211–215) |
| Leyyo, `@Lazy()` controllers | 1 s             | 9                 | 281 ms (232–306)                            | 2.08 ms (1.81–2.43)       | 64.11 ms (38.19–82.13) | 371, 3                 | 20.8 MB           | 118 MB (117–120) |
|                              | 10 s            | 99                | 436 ms (398–460)                            | 1.63 ms (1.56–1.81)       | 9.21 ms (6.28–9.56)    | 371, 3                 | 21.4 MB           | 123 MB (122–124) |
|                              | 30 s            | 299               | 749 ms (739–758)                            | 1.55 ms (1.46–1.66)       | 3.90 ms (2.84–4.99)    | 371, 3                 | 21.8 MB           | 133 MB (132–134) |
|                              | 60 s            | 599               | 1,221 ms (1,179–1,273)                      | 1.52 ms (1.40–1.61)       | 3.45 ms (2.88–4.72)    | 371, 3                 | 22.0 MB           | 149 MB (148–151) |
| Leyyo, units (`lazyEntry`)   | 1 s             | 8                 | 290 ms (260–300)                            | 2.35 ms (1.95–2.74)       | 64.66 ms (38.15–67.76) | 388, 3                 | 21.5 MB           | 117 MB (116–118) |
|                              | 10 s            | 98                | 444 ms (420–474)                            | 1.64 ms (1.54–1.70)       | 7.86 ms (5.67–19.87)   | 388, 3                 | 22.0 MB           | 125 MB (125–127) |
|                              | 30 s            | 298               | 739 ms (718–793)                            | 1.51 ms (1.44–1.62)       | 3.11 ms (2.71–4.61)    | 388, 3                 | 22.4 MB           | 134 MB (131–135) |
|                              | 60 s            | 598               | 1,179 ms (1,131–1,274)                      | 1.47 ms (1.38–1.60)       | 3.11 ms (2.57–3.98)    | 388, 3                 | 22.7 MB           | 151 MB (151–154) |
| NestJS, eager modules        | 1 s             | 1                 | 974 ms (933–1,013)                          | –                         | –                      | 2,579, 20              | 47.0 MB           | 186 MB (182–188) |
|                              | 10 s            | 91                | 1,080 ms (1,040–1,130)                      | 1.11 ms (1.09–1.22)       | 2.80 ms (1.96–3.21)    | 2,579, 20              | 47.4 MB           | 187 MB (183–197) |
|                              | 30 s            | 291               | 1,308 ms (1,264–1,409)                      | 1.09 ms (1.05–1.21)       | 2.64 ms (2.13–3.46)    | 2,579, 20              | 47.6 MB           | 189 MB (184–199) |
|                              | 60 s            | 591               | 1,647 ms (1,587–1,727)                      | 1.06 ms (0.99–1.09)       | 2.34 ms (2.11–3.20)    | 2,579, 20              | 47.8 MB           | 202 MB (197–207) |
| NestJS, `LazyModuleLoader`   | 1 s             | 7                 | 450 ms (430–493)                            | 1.70 ms (1.32–1.81)       | 64.59 ms (37.73–79.09) | 1,094, 3               | 23.5 MB           | 124 MB (122–125) |
|                              | 10 s            | 97                | 577 ms (559–613)                            | 1.28 ms (1.14–1.53)       | 8.10 ms (6.15–8.76)    | 1,094, 3               | 23.9 MB           | 126 MB (124–127) |
|                              | 30 s            | 297               | 832 ms (806–863)                            | 1.24 ms (1.16–1.28)       | 3.45 ms (2.34–4.27)    | 1,094, 3               | 24.1 MB           | 134 MB (132–135) |
|                              | 60 s            | 597               | 1,198 ms (1,139–1,239)                      | 1.19 ms (1.11–1.22)       | 2.66 ms (2.32–2.86)    | 1,094, 3               | 24.4 MB           | 145 MB (143–145) |

#### The first minute, bundled, one file

| Row                          | After the spawn | Requests answered | Time answering, the waking request included | p50 of the later requests | p99                    | Modules, area packages | Heap after `gc()` | RSS              |
| ---------------------------- | --------------- | ----------------- | ------------------------------------------- | ------------------------- | ---------------------- | ---------------------- | ----------------- | ---------------- |
| Leyyo, eager controllers     | 1 s             | 8                 | 302 ms (298–312)                            | 2.33 ms (2.07–2.44)       | 7.46 ms (6.79–8.86)    | –                      | 31.2 MB           | 193 MB (192–196) |
|                              | 10 s            | 98                | 458 ms (455–486)                            | 1.72 ms (1.68–1.95)       | 3.60 ms (2.92–3.92)    | –                      | 31.8 MB           | 196 MB (195–198) |
|                              | 30 s            | 298               | 803 ms (755–836)                            | 1.60 ms (1.58–1.68)       | 3.24 ms (2.80–6.84)    | –                      | 32.1 MB           | 197 MB (196–199) |
|                              | 60 s            | 598               | 1,242 ms (1,199–1,325)                      | 1.50 ms (1.43–1.63)       | 3.44 ms (2.88–4.07)    | –                      | 32.6 MB           | 215 MB (211–216) |
| Leyyo, `@Lazy()` controllers | 1 s             | 8                 | 247 ms (243–257)                            | 2.46 ms (2.13–3.49)       | 14.61 ms (13.37–15.24) | –                      | 19.7 MB           | 154 MB (150–156) |
|                              | 10 s            | 98                | 404 ms (397–449)                            | 1.82 ms (1.54–2.16)       | 4.62 ms (3.88–7.75)    | –                      | 20.3 MB           | 156 MB (152–158) |
|                              | 30 s            | 298               | 737 ms (696–780)                            | 1.63 ms (1.46–1.72)       | 3.82 ms (3.43–4.59)    | –                      | 20.7 MB           | 160 MB (157–162) |
|                              | 60 s            | 598               | 1,188 ms (1,119–1,327)                      | 1.51 ms (1.39–1.75)       | 3.40 ms (3.26–3.70)    | –                      | 21.0 MB           | 180 MB (177–182) |
| Leyyo, units (`lazyEntry`)   | 1 s             | 8                 | 242 ms (239–246)                            | 2.71 ms (2.39–2.98)       | 13.58 ms (12.85–15.71) | –                      | 19.8 MB           | 155 MB (153–158) |
|                              | 10 s            | 98                | 399 ms (396–412)                            | 1.72 ms (1.64–1.89)       | 4.31 ms (3.95–6.84)    | –                      | 20.5 MB           | 157 MB (155–160) |
|                              | 30 s            | 298               | 718 ms (694–737)                            | 1.56 ms (1.51–1.64)       | 3.45 ms (3.00–4.38)    | –                      | 20.9 MB           | 161 MB (160–164) |
|                              | 60 s            | 598               | 1,180 ms (1,119–1,240)                      | 1.52 ms (1.45–1.64)       | 3.10 ms (2.80–3.43)    | –                      | 21.1 MB           | 182 MB (179–185) |
| NestJS, eager modules        | 1 s             | 8                 | 303 ms (301–307)                            | 1.50 ms (1.37–2.00)       | 2.19 ms (1.79–2.40)    | –                      | 31.7 MB           | 178 MB (177–181) |
|                              | 10 s            | 98                | 407 ms (399–418)                            | 1.12 ms (1.01–1.19)       | 2.35 ms (1.94–2.63)    | –                      | 32.0 MB           | 180 MB (178–182) |
|                              | 30 s            | 298               | 619 ms (601–620)                            | 1.03 ms (1.00–1.05)       | 2.18 ms (2.03–2.50)    | –                      | 32.2 MB           | 182 MB (180–184) |
|                              | 60 s            | 598               | 923 ms (917–936)                            | 0.99 ms (0.96–1.02)       | 2.22 ms (2.02–3.13)    | –                      | 32.4 MB           | 191 MB (185–194) |
| NestJS, `LazyModuleLoader`   | 1 s             | 8                 | 230 ms (226–238)                            | 1.77 ms (1.63–2.11)       | 12.68 ms (9.77–14.09)  | –                      | 20.8 MB           | 147 MB (146–149) |
|                              | 10 s            | 98                | 335 ms (319–357)                            | 1.09 ms (0.96–1.31)       | 3.95 ms (3.09–5.28)    | –                      | 21.2 MB           | 149 MB (148–151) |
|                              | 30 s            | 298               | 541 ms (528–596)                            | 1.01 ms (0.96–1.18)       | 3.23 ms (2.14–4.33)    | –                      | 21.4 MB           | 154 MB (153–157) |
|                              | 60 s            | 598               | 867 ms (831–929)                            | 1.00 ms (0.96–1.12)       | 2.44 ms (2.21–3.86)    | –                      | 21.7 MB           | 168 MB (164–170) |

#### The first minute, like with like

| Build, measure (Leyyo / NestJS; ms, MB)         | Eager: Leyyo / NestJS                 | Lazy: `@Lazy()` / `LazyModuleLoader`  | Lazy: units / `LazyModuleLoader`      |
| ----------------------------------------------- | ------------------------------------- | ------------------------------------- | ------------------------------------- |
| plain `node dist`, the waking request (rentals) | +13% (+7 to +56): 842 / 974           | +49% (+42 to +57): 197 / 388          | +46% (+39 to +50): 208 / 388          |
| plain `node dist`, time answering at 1 s        | +13% (+7 to +54): 844 / 974           | +38% (+29 to +53): 281 / 450          | +36% (+30 to +47): 290 / 450          |
| plain `node dist`, time answering at 10 s       | +6% (+1 to +44): 1012 / 1080          | +24% (+18 to +35): 436 / 577          | +23% (+15 to +31): 444 / 577          |
| plain `node dist`, time answering at 30 s       | equal (−1%, −8 to +33): 1324 / 1308   | +10% (+6 to +14): 749 / 832           | +11% (+2 to +17): 739 / 832           |
| plain `node dist`, time answering at 60 s       | equal (−8%, −15 to +18): 1777 / 1647  | equal (−2%, −12 to +5): 1221 / 1198   | equal (+2%, −12 to +9): 1179 / 1198   |
| plain `node dist`, p50 at 60 s                  | −41% (−54 to −26): 1.50 / 1.06        | −27% (−45 to −15): 1.52 / 1.19        | −23% (−44 to −14): 1.47 / 1.19        |
| plain `node dist`, p99 at 60 s                  | −49% (−74 to −7): 3.48 / 2.34         | −30% (−104 to −1): 3.45 / 2.66        | equal (−17%, −72 to +10): 3.11 / 2.66 |
| plain `node dist`, heap at 60 s                 | +5%: 45.6 / 47.8                      | +9% (+9 to +10): 22.0 / 24.4          | +7% (+6 to +7): 22.7 / 24.4           |
| plain `node dist`, RSS at 1 s                   | equal (−2%, −7 to +1): 191 / 186      | +5% (+2 to +6): 118 / 124             | +6% (+3 to +7): 117 / 124             |
| plain `node dist`, RSS at 60 s                  | −6% (−9 to −2): 214 / 202             | −3% (−6 to −2): 149 / 145             | −5% (−8 to −4): 151 / 145             |
| bundled, one file, the waking request (rentals) | +4% (+0 to +7): 280 / 291             | equal (−6%, −8 to +1): 218 / 206      | equal (−3%, −7 to +2): 212 / 206      |
| bundled, one file, time answering at 1 s        | equal (+0%, −4 to +3): 302 / 303      | −8% (−14 to −2): 247 / 230            | −5% (−9 to −0): 242 / 230             |
| bundled, one file, time answering at 10 s       | −12% (−22 to −9): 458 / 407           | −21% (−41 to −11): 404 / 335          | −19% (−29 to −11): 399 / 335          |
| bundled, one file, time answering at 30 s       | −30% (−39 to −22): 803 / 619          | −36% (−48 to −17): 737 / 541          | −33% (−39 to −16): 718 / 541          |
| bundled, one file, time answering at 60 s       | −35% (−45 to −28): 1242 / 923         | −37% (−60 to −20): 1188 / 867         | −36% (−49 to −20): 1180 / 867         |
| bundled, one file, p50 at 60 s                  | −52% (−69 to −40): 1.50 / 0.99        | −51% (−83 to −24): 1.51 / 1.00        | −52% (−71 to −29): 1.52 / 1.00        |
| bundled, one file, p99 at 60 s                  | equal (−55%, −101 to +8): 3.44 / 2.22 | equal (−40%, −68 to +15): 3.40 / 2.44 | equal (−27%, −56 to +27): 3.10 / 2.44 |
| bundled, one file, heap at 60 s                 | −0%: 32.6 / 32.4                      | +3%: 21.0 / 21.7                      | +2%: 21.1 / 21.7                      |
| bundled, one file, RSS at 1 s                   | −8% (−10 to −6): 193 / 178            | −5% (−7 to −1): 154 / 147             | −6% (−8 to −3): 155 / 147             |
| bundled, one file, RSS at 60 s                  | −13% (−17 to −9): 215 / 191           | −7% (−11 to −4): 180 / 168            | −8% (−13 to −5): 182 / 168            |

Every run and every request: `results/first-minute-2026-12-10.json`.

### One vCPU, 512 MB and 1024 MB

Not run. The command of "On a function-shaped machine" was written and read, not executed (no
container was started in this work). There is no number for a limited machine on this page, and
the tables above say nothing about one vCPU: there the measuring command shares the processor with
the application, and 512 MB is a real limit where the developer machine had none.

### What the numbers say

Each sentence is a row of the tables above. "Lower by" is in the unit of the table; the
percentages are the tables' own, (Nest − Leyyo) / Nest of the medians.

- **The waking request, plain `node dist`: Leyyo ahead, eager and lazy.** Eager against eager:
  441 to 451 ms against 512 to 524 ms, 70 to 77 ms (14 to 15%) less on all four first requests; the
  low ends of the ranges are +1 to +3%, so the two rows almost touch. `@Lazy()` against
  `LazyModuleLoader`: 154 against 225 ms on `/ping` (71 ms, 32%) and 271 against 324 ms on admin
  (53 ms, 16%). On rentals (162 against 230 ms) and billing (191 against 254 ms) the rule says
  "equal": one of the 20 Leyyo runs of each cell took 283 ms; the next slowest took 175 ms and
  199 ms, and NestJS's fastest 221 ms and 238 ms (the results file). Units against
  `LazyModuleLoader`: 43 to 59 ms (13 to 26%) less on all four.
- **The waking request, bundled: equal in all twelve comparisons.** Eager: Leyyo's medians are 10
  to 14 ms lower (269 to 284 ms against 283 to 298 ms). Lazy: NestJS's medians are 7 to 11 ms lower
  (194 to 227 ms against 201 to 238 ms for `@Lazy()` and 203 to 238 ms for units). The ranges
  overlap in every cell, so neither is ahead.
- **What bundling does to a row.** The eager rows gain most: NestJS 226 to 238 ms (43 to 46%),
  Leyyo 167 to 176 ms (37 to 40%). NestJS's lazy row gains 32 to 97 ms on rentals, billing and
  admin (14 to 30%) and is equal on `/ping` (225 → 194 ms). Leyyo's lazy rows get slower on a
  light first request: `@Lazy()` 154 → 201 ms on `/ping`, units 166 → 203 ms on `/ping` and
  174 → 207 ms on rentals; they are equal on billing, and on admin units gain (281 → 238 ms) and
  `@Lazy()` is equal (271 → 238 ms). A bundle is read whole at the start, whatever the first
  request needs ("What each side writes"). So the fastest waking request of the run is Leyyo's
  `@Lazy()` row as plain files (154 ms on `/ping`), and bundling removes Leyyo's lead over NestJS
  on the lazy rows: 13 to 32% plain, equal with NestJS's medians lower when bundled.
- **Memory after the waking request** (medians; the command prints no range here). Plain: Leyyo's
  heap is 1.8 to 3.1 MB lower in every cell and it has loaded fewer modules (143 against 866 on
  `/ping` lazy, 1,917 against 2,579 eager); the RSS of the eager rows is 3 to 6 MB lower on NestJS
  (186 to 190 MB against 189 to 196 MB); the RSS of the lazy rows is within 2 MB of each other on
  `/ping`, rentals and billing, and 8 to 9 MB lower on Leyyo on admin (132 and 133 MB against
  141 MB). Bundled: Leyyo's heap is 0.4 to 1.7 MB lower; the RSS is lower on NestJS in every cell,
  by 13 to 18 MB eager (175 to 183 MB against 193 to 196 MB) and by 3 to 7 MB lazy (146 to 155 MB
  against 150 to 158 MB). On both sides a lazy row has a higher RSS bundled than plain (`/ping`:
  Leyyo 110 → 150 MB, NestJS 111 → 146 MB).
- **The first minute, plain: Leyyo's lead of the waking request is used up within the minute.**
  Time answering, Leyyo against NestJS: at 1 s 13% lower eager (844 against 974 ms), 38% lower
  `@Lazy()` (281 against 450 ms) and 36% lower units (290 against 450 ms); at 10 s 6%, 24% and 23%
  lower; at 30 s equal eager (1,324 against 1,308 ms) and 10% and 11% lower lazy (749 and 739
  against 832 ms); at 60 s equal in all three (1,777 against 1,647 ms eager; 1,221 and 1,179
  against 1,198 ms lazy). Summed from the results file (median of the five runs): the waking
  request was 132 ms (eager), 191 ms (`@Lazy()`) and 180 ms (units) shorter on Leyyo, and the
  about 595 requests after it took 275 ms, 210 ms and 156 ms longer (950, 1,030 and 976 ms against
  675 ms eager and 820 ms lazy).
- **The first minute, bundled: NestJS ahead from 10 s on.** Time answering: at 1 s equal eager
  (302 against 303 ms), and NestJS 17 ms and 12 ms lower lazy (230 against 247 and 242 ms; 8% and
  5%, the range of units ending at −0); at 10 s NestJS 51, 69 and 64 ms lower (12%, 21%, 19%); at
  30 s 184, 196 and 177 ms lower (30%, 36%, 33%); at 60 s 319, 321 and 313 ms lower (35%, 37%,
  36%): 923 against 1,242 ms eager, 867 against 1,188 and 1,180 ms lazy. The waking request of
  these runs: Leyyo 11 ms lower eager (280 against 291 ms, range +0 to +7), equal lazy (218 and
  212 against 206 ms).
- **A request after the first takes longer on Leyyo.** p50 of the later requests over the minute:
  1.47 to 1.52 ms against 1.06 ms (eager) and 1.19 ms (lazy) plain, 1.50 to 1.52 ms against 0.99 ms
  and 1.00 ms bundled; 0.28 to 0.44 ms more plain and 0.51 to 0.52 ms more bundled, on a route
  that answers in about a millisecond, timed by a client on the same machine. The ranges do not
  overlap in any of the six comparisons. p99 at 60 s: NestJS lower against eager plain (2.34
  against 3.48 ms) and against `@Lazy()` plain (2.66 against 3.45 ms, the range ending at −1);
  equal in the other four, with NestJS's median 0.45 to 1.22 ms lower in all six.
- **The first call of an area.** On the lazy rows it is the p99 at 1 s, and equal: about 64 ms on
  all three plain (the first call of billing loads stripe), 12.7 to 14.6 ms bundled. On the eager
  rows nothing is left to load, and the first call of billing still took 7.1 to 9.3 ms on Leyyo
  against 0.8 to 2.0 ms on NestJS bundled, and 3.6 to 9.4 ms against 1.4 to 3.2 ms plain (the
  results file; in the table it is the p99 at 1 s of the bundled rows, 7.46 against 2.19 ms).
- **Memory over the minute.** Heap at 60 s (two runs): plain 1.7 to 2.4 MB lower on Leyyo (45.6
  against 47.8 MB eager, 22.0 and 22.7 against 24.4 MB lazy); bundled 0.2 MB lower on NestJS eager
  (32.4 against 32.6 MB) and 0.6 to 0.7 MB lower on Leyyo lazy. RSS, plain: at 1 s equal eager and
  6 to 7 MB lower on Leyyo lazy (118 and 117 against 124 MB); at 60 s lower on NestJS in all three,
  by 12 MB eager (202 against 214 MB) and by 4 and 6 MB lazy (145 against 149 and 151 MB). RSS,
  bundled: lower on NestJS at both points, by 15, 7 and 8 MB at 1 s and by 24, 12 and 14 MB at 60 s
  (191 against 215 MB eager, 168 against 180 and 182 MB lazy). The RSS grows over the minute on
  every row, by 22 to 34 MB on Leyyo and by 13 to 21 MB on NestJS; the largest value in the tables is
  216 MB.
- **The plain waking request is slower in the minute part than in the waking part**, on both
  sides, and the comparison above depends on which one is read. Rentals as the first request,
  waking part → minute part: Leyyo eager 441 → 842 ms, `@Lazy()` 162 → 197 ms, units 174 →
  208 ms; NestJS eager 518 → 974 ms, `LazyModuleLoader` 230 → 388 ms. Bundled the two parts agree
  within 9 ms on every row (272 → 280, 209 → 218, 207 → 212, 286 → 291, 198 → 206 ms). In the
  waking part the same build starts again within seconds; in the minute part about every ten
  minutes. The difference is 0.18 to 0.24 ms per module the row loads (401 ms for 1,917 modules,
  456 ms for 2,579, 158 ms for 869), so it follows the number of files, not the framework; the
  cause was not looked into. One of the five plain Leyyo eager minutes, the first after the waking
  part, woke in 446 ms like the waking part; it is the low end of that row's ranges (465–871 ms at
  1 s) and the reason the eager comparison reaches +56. Leyyo's larger plain lead in the minute
  part (49% against 30% on `@Lazy()`) comes with this effect: it loads fewer files.
- **Requests answered**: 591 to 599 of the 600 a minute could hold; the difference between the
  rows is the length of the waking request, after which the traffic starts.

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
  bundles about 1.3 to 1.6 MB smaller.
- **Equal, timed:** the waking request from a bundle, in all twelve comparisons (eager: Leyyo's
  medians 10 to 14 ms lower; lazy: NestJS's 7 to 11 ms lower); the time answering after 60 s as
  plain `node dist` (1,777 against 1,647 ms eager, 1,221 and 1,179 against 1,198 ms lazy); the p99
  at 60 s in four of six comparisons; the first call of a lazy area (about 64 ms plain, 13 to
  15 ms bundled); the RSS of the plain eager rows at 1 s.
- **NestJS ahead: a request after the first.** p50 0.99 to 1.19 ms against 1.47 to 1.52 ms, in
  all six comparisons; p99 at 60 s against the plain eager and `@Lazy()` rows (2.34 against
  3.48 ms, 2.66 against 3.45 ms).
- **NestJS ahead: the time answering from a bundle, from 10 s on.** 407 against 458 ms eager and
  335 against 404 and 399 ms lazy at 10 s; 923 against 1,242 ms and 867 against 1,188 and 1,180 ms
  at 60 s (35 to 37%). At 1 s its lazy row is 12 to 17 ms lower too.
- **NestJS ahead: RSS.** From a bundle in every cell: 3 to 18 MB after the waking request, 12 to
  24 MB after 60 s. As plain files: 3 to 6 MB on the eager rows after the waking request, 4 to
  12 MB on every row after 60 s.
- **NestJS ahead: what bundling gives.** Its lazy row wakes 32 to 97 ms sooner from a bundle;
  Leyyo's lazy rows wake 33 to 47 ms later from one on a light first request.
- **Leyyo ahead, timed:** the waking request as plain `node dist` (70 to 77 ms eager, 53 to 71 ms
  `@Lazy()` on `/ping` and admin, 43 to 59 ms units; rentals and billing of `@Lazy()` equal by the
  rule), and with it the time answering up to 10 s eager and up to 30 s lazy; the heap as plain
  files (1.7 to 3.1 MB); the RSS of the plain lazy rows at 1 s (6 to 7 MB).

## Findings against Leyyo

From the run of 2026-12-10 (one run, a machine that was not idle; "What the numbers say" has the
rows). None of them was looked into: the command measures from outside and does not say where
the time or the memory goes.

1. **A request after the first takes about half a millisecond longer than on NestJS.** p50 1.47
   to 1.52 ms against 1.06 and 1.19 ms plain and 0.99 and 1.00 ms bundled, on areas that do a few
   lines of work; over the about 595 later requests of a minute 156 to 275 ms more plain and 310
   to 333 ms more bundled (the results file). Both sides log at their production defaults with
   the output discarded; whether Leyyo writes a line per request there was not checked.
2. **From a bundle, Leyyo is behind in time answering from 10 s on**, on every row: 51 to 69 ms at
   10 s, 313 to 321 ms (35 to 37%) at 60 s, at 10 requests a second. Its waking request is equal
   there, so nothing offsets finding 1.
3. **As plain files, the lead of the waking request does not outlast the minute** at 10 requests
   a second: equal with NestJS at 30 s on the eager row and at 60 s on all three, where NestJS's
   median is 130 ms lower eager and 23 ms lower against `@Lazy()`, and Leyyo's 19 ms lower on
   units.
4. **Bundling makes Leyyo's lazy rows wake later on a light first request**: `@Lazy()` 154 →
   201 ms on `/ping`; units 166 → 203 ms on `/ping` and 174 → 207 ms on rentals. NestJS's lazy row
   gets faster or stays equal, and from a bundle its medians are 7 to 11 ms below Leyyo's (equal by
   the rule).
5. **RSS.** From a bundle NestJS is lower in every cell: 13 to 18 MB eager and 3 to 7 MB lazy after
   the waking request, 24 MB eager and 12 to 14 MB lazy after 60 s. As plain files NestJS is 3 to
   6 MB lower on the eager rows after the waking request and 4 to 12 MB lower on every row after
   60 s. Over the minute Leyyo's RSS grows by 22 to 34 MB, NestJS's by 13 to 21 MB; the heap after
   a collection grows by 1.2 to 1.5 MB on Leyyo and by 0.7 to 0.9 MB on NestJS, so most of that growth is
   outside the collected heap.
6. **The first call of an area on the eager row is slow**: 7.1 to 9.3 ms for the first call of
   billing from a bundle, against 0.8 to 2.0 ms on NestJS's eager row (3.6 to 9.4 ms against 1.4
   to 3.2 ms plain), with every module loaded at the start.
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
