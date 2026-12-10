# The first minute, as a serverless function lives it

A process on a function platform is started by a request, answers for a while and is thrown
away; what counts is its first minute, not its week. This topic takes the twenty-area application
of `workspaces/lazy-curve` (nvl-68) and measures that minute: the request that wakes the process,
then the first 60 seconds of the traffic to the areas that are called every minute. Each row runs
as plain `node dist` and bundled into one file with esbuild, on the developer machine and on a
function-shaped machine (one vCPU, 512 MB and 1024 MB). Todo nvl-75 of leyyo/common-mono; it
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
about 80 minutes in all, estimated from the quick run, not measured. `--minute-runs 3
--minute-memory-runs 1` brings it to about 50. Nothing else should run on the machine beside it:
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

Not measured yet: `node workspaces/first-minute/commands/measure.cjs` has not run alone on the machine; the numbers come with that run. <!-- RESULTS-PENDING -->

### One vCPU, 512 MB

Not measured yet: `node workspaces/first-minute/commands/measure.cjs` has not run alone on the machine; the numbers come with that run. <!-- RESULTS-PENDING -->

### One vCPU, 1024 MB

Not measured yet: `node workspaces/first-minute/commands/measure.cjs` has not run alone on the machine; the numbers come with that run. <!-- RESULTS-PENDING -->

### What the numbers say

Not measured yet: `node workspaces/first-minute/commands/measure.cjs` has not run alone on the machine; the numbers come with that run. <!-- RESULTS-PENDING -->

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
- The times and the memory: see "What the numbers say".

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
