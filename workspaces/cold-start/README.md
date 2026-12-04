# Cold start

How long does a process take from its start to its first answer, and what does it hold then, when
the application has 50 routes and when it has 200 (nvl-14)? The same application of the Velo bike
shop on both sides: forty resources (bikes, helmets, locks, ...), each with the same five routes
(a list, one record, create, change, remove), a service that keeps its rows in memory and DTOs
that are validated. The 50-route application loads the first ten resources, the 200-route one all
forty; both load every controller at the start (eager), and `GET /ping` answers beside them. Each
is measured as `tsc` builds it and bundled with esbuild.

Two neighbours measure what this topic leaves out, and are not measured again here:
`workspaces/lazy` and `workspaces/lazy-curve` (nvl-9, nvl-68, nvl-76) start applications whose
areas each bring a real package (pdfkit, exceljs, stripe, ...), eager and lazy, and
`workspaces/footprint` starts the hello world of `leyyo new` and of `nest new`. Here a resource has
no package of its own: what grows from 50 to 200 routes is the application's own code and what the
framework does with it. Throughput is common-78, the first minute of a serverless function nvl-75.

```sh
npm test -w @leyyo/nest-vs-leyyo-cold-start              # nvl-t839 to nvl-t854, no time measured
node workspaces/cold-start/commands/measure.cjs          # the measurement, about 3 minutes
node workspaces/cold-start/commands/measure.cjs --quick  # 2 + 1 processes per row, about 20 seconds
```

It needs no container. The suite and the command write the copies of the applications into a
folder `nvl-cold-start-*` under the temp folder of the system (about 90 MB at its peak) and remove
it at their end, also after a failure.

Tested (2026-12-04): Node.js 24.22.1, TypeScript 6.0.3, esbuild 0.28.2; `@nestjs/core`,
`@nestjs/common`, `@nestjs/platform-express` and `@nestjs/platform-fastify` 12.6.3 (Express 5.3.0,
Fastify 5.12.8), `@nestjs/mapped-types` 12.0.1, class-validator 0.15.1, class-transformer 0.5.1;
`@leyyo/core` 2.0.167, `@leyyo/server` 2.0.77 on `@leyyo/server-node` 2.0.22, `@leyyo/common-http`
2.0.67, `@leyyo/security` 2.0.33, `@leyyo/build` 2.0.51.

## The rows

| Row                             | Where                                           | What it is                                                                                                                                                        |
| ------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo, `tsc` output             | `leyyo/`, `dist/main-50.js`, `dist/main-200.js` | Leyyo on `node:http` (`@leyyo/server-node`); the entry imports every controller, each with `@Input` and `@Output` DTOs                                            |
| Leyyo, esbuild bundle           | `leyyo/`, `dist-bundle/main-*.mjs`              | the same entry as one file, every package inside; the assets of the packages beside it (`leyyo-build assets`, "Next to a bundle" of the README of `@leyyo/build`) |
| NestJS, Express, `tsc` output   | `nest/`, `dist/express-*.main.js`               | NestJS as its documentation sets it up: `NestFactory.create(AppModule)` on Express, a module per resource as `nest g resource` writes it, `ValidationPipe`        |
| NestJS, Express, esbuild bundle | `nest/`, `dist-bundle/express-*.main.mjs`       | the same entry as one file; class-validator and class-transformer are left out and installed beside it (see "What bundling takes")                                |
| NestJS, Fastify, `tsc` output   | `nest/`, `dist/fastify-*.main.js`               | the same modules on `FastifyAdapter` of `@nestjs/platform-fastify`, the other platform of the documentation; a row of its own, never instead of Express           |
| NestJS, Fastify, esbuild bundle | `nest/`, `dist-bundle/fastify-*.main.mjs`       | the same entry as one file; class-validator and class-transformer beside it                                                                                       |

Each row exists at 50 and at 200 routes: twelve processes. The resources are written by
`commands/generate.cjs` (forty times the same resource under another name) and committed; the
suite checks that the committed files are what the generator writes (nvl-t852).

The two sides answer the same requests, with these differences, each as its framework does it by
default (nvl-t851):

| Request                    | Leyyo                                            | NestJS (Express and Fastify)                    |
| -------------------------- | ------------------------------------------------ | ----------------------------------------------- |
| `GET /bikes`               | a page, `{ items, pagination }` (`PageQuery`)    | an array, as `nest g resource` writes `findAll` |
| `POST /bikes`, wrong body  | 422, `leyyo.core.ValidationError` with its items | 400, `message` an array of texts                |
| `POST /bikes`, extra field | 201, the field dropped                           | 201, the field dropped (`whitelist: true`)      |
| `DELETE /bikes/:id`        | 204                                              | 200                                             |

## Method

1. **Build.** Each application with its own `npm run build`: `tsc` into `dist/` (ES modules, the
   compiler options of the repository; NestJS with `experimentalDecorators` and
   `emitDecoratorMetadata`, Leyyo with the standard decorators, which `tsc` rewrites for Node.js),
   then `commands/bundle.cjs`.
2. **Bundle.** The method of nvl-9 (`workspaces/lazy/commands/stats.cjs`): esbuild bundles the
   output of `tsc` into one ES module, every package inside, `platform: node`, `keepNames` (Leyyo
   takes an FQN from a class name), a `createRequire` banner for the CommonJS packages; no
   minifying, no code splitting. For NestJS thirteen packages are left out that it imports only
   when they are installed or used and that an installation of this application does not have
   (`@nestjs/microservices`, `@nestjs/websockets`, `@fastify/static`, `ioredis`, ...; the list is
   in `commands/bundle.cjs`): a team that bundles the application on its own has to name them, or
   esbuild does not build. class-validator and class-transformer are left out too and installed
   beside the bundle, with the three packages they depend on (see "What bundling takes"). For Leyyo `leyyo-build assets dist-bundle` copies the assets of its packages (texts, type
   records) beside the bundle, as the README of `@leyyo/build` tells.
3. **Deploy.** `commands/deploy.cjs` copies each application out of the repository: `dist/` with
   a `node_modules` of the production packages of that application alone (what
   `npm install --omit=dev` would install for it: its dependencies, theirs, and the peers that are
   not optional; copied from the repository's `node_modules`, so nothing is downloaded), and the
   bundle with only what its side deploys beside it: the assets for Leyyo, the five packages for
   NestJS. A start from the workspace would not
   be the application's own: the monorepo keeps the packages of every topic in one `node_modules`,
   and NestJS loads `@nestjs/microservices` and `@nestjs/websockets` at its start whenever it finds
   them (nvl-t847). `workspaces/footprint` installs from the registries instead; here the packages
   are the ones `package-lock.json` already holds.
4. **One process at a time**, a fresh one per run, `NODE_ENV=production`, the environment reduced
   to `PATH` and the port, logging as each framework has it by default: NestJS writes its start
   log (a line per module, controller and route), Leyyo four JSON lines (nvl-t850). In the timing
   pass stdout and stderr are thrown away (`stdio: 'ignore'`).
5. **Timing pass**, nothing preloaded, 20 processes per row. The clock starts right before the
   spawn and stops at the first 200 of `GET /ping`, polled every 2 ms on a new connection, a
   refused connection retried (the method of `workspaces/footprint` and `workspaces/lazy`). Then
   the RSS of the process is read from outside with `ps -o rss=`, the first `POST /bikes` is timed
   (the first request with a body: validation and the handler) and the first `GET` of every list
   (10 or 40 requests, summed). A start of `node -e ""` is timed in every round as the floor.
6. **Memory pass**, `workspaces/lazy/commands/measure.cjs` preloaded (`--require`), 10 processes
   per row: after the first 200 it answers the modules loaded (`module.registerHooks`, ES modules
   and CommonJS alike), `heapUsed` after a full collection and the RSS; again after every route of
   every resource has answered once (five requests per resource). What the process wrote to stdout
   and stderr by then is counted in lines and bytes.
7. **Rows alternate**, every round in another order; one start per row before the runs is not
   counted (it fills the file cache of the operating system).
8. **Like with like.** Leyyo against NestJS on Express and against NestJS on Fastify, the same
   size and the same build: (Nest − Leyyo) / Nest of the medians, positive when Leyyo is lower,
   "equal" where the min–max ranges of the two rows overlap (`workspaces/lazy/commands/stats.cjs`).

The command prints the tables below as Markdown and writes every run to
`results/cold-start-<date>.json` (Node.js version, platform, CPU model, package versions,
parameters, what was deployed, every run; no host name, no user name, no path of the machine;
nvl-t854). The real run takes about 3 minutes (the two builds, then 372 processes); nothing else
that uses the CPU or the disk should run beside it, in particular no other measurement of this
repository, no build and no test run.

## What the suite asserts

Facts that do not depend on the clock; the suite passes on a busy machine.

| Fact                                                                                                                                             | Leyyo                                                               | NestJS                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Every route of every resource answers, at 50 and at 200 routes; a route of the fortieth resource is a 404 in the 50-route application            | yes; the start log says `"routes":51` and `"routes":201` (nvl-t839) | yes, on Express and on Fastify alike; a `Mapped {…} route` line per route (nvl-t840, nvl-t841)            |
| The bundle, started outside the repository, answers every route as the `tsc` output does                                                         | yes, with its assets folder beside it (nvl-t842)                    | yes, with class-validator and class-transformer installed beside it, on Express and on Fastify (nvl-t843) |
| The bundle with every package inside and nothing beside it                                                                                       | not built: the row above is that bundle and its assets              | starts and answers, but a `PATCH` answers 200 and changes nothing, and nothing is logged (nvl-t844)       |
| The modules of a bundle                                                                                                                          | one, at the start and after every route was called (nvl-t845)       | one, and the files of class-validator, class-transformer, validator and libphonenumber-js (nvl-t845)      |
| From 50 to 200 routes the `tsc` output loads the six files of each of the 30 more resources and not one package file more                        | yes (nvl-t846)                                                      | yes (nvl-t846)                                                                                            |
| The package files a start of the `tsc` output loads                                                                                              | the fewest                                                          | more than three times Leyyo's, on Express and on Fastify (nvl-t846)                                       |
| The heap after the start, after a full collection: at 200 routes more than at 50, less than twice as much, and under 64 MB, as built and bundled | yes (nvl-t848)                                                      | yes (nvl-t848)                                                                                            |
| Calling every route once adds less than half of the heap of the start                                                                            | yes (nvl-t849)                                                      | yes (nvl-t849)                                                                                            |
| What a start writes in production                                                                                                                | four JSON lines at 50 and at 200 routes (nvl-t850)                  | 210 lines more at 200 routes than at 50: 30 modules, 30 controllers, 150 routes (nvl-t850)                |

## What bundling takes

Both sides bundle the output of `tsc` with one esbuild call per entry (`commands/bundle.cjs`).

- **Leyyo:** `keepNames`, since an FQN is taken from a class name (nvl-9), and
  `leyyo-build assets dist-bundle`, which copies the texts and type records of the Leyyo packages
  beside the bundle. The bundle answers every route as the `tsc` output does (nvl-t842).
- **NestJS, the packages it does not have:** thirteen names in `external`, or esbuild stops with
  `Could not resolve "@fastify/multipart"` and the like (in this repository only for the three
  `@fastify/*` names: other topics install the other ten, and without the list esbuild would
  bundle them in).
- **NestJS, class-validator and class-transformer:** `PartialType` of `@nestjs/mapped-types`
  (the `UpdateBikeDto` of `nest g resource`) reads both packages through
  `createRequire(import.meta.url)`, which esbuild leaves out of a bundle without a warning. The
  bundle with every package inside builds, starts and answers; `UpdateBikeDto` then inherits no
  validation rule, `whitelist: true` drops every field of the body, and `PATCH /bikes/bike-1` with
  `{ "price": 7 }` answers 200 with the price unchanged; a wrong value is not refused either, and
  the log has no line about it (nvl-t844). The comment of `loadPackageSync` in `@nestjs/common`
  names the cause and the way out: mark the package as external. So the measured bundles leave
  the two out and have them installed beside the bundle (five packages with theirs:
  class-validator, class-transformer, validator, libphonenumber-js, `@types/validator`), and then
  answer as the `tsc` output does (nvl-t843). webpack, the bundler of the NestJS CLI, resolves
  such a `require`; it is not installed here (see "Not measured").

## What each side writes

Files and lines without blanks and comments, as `commands/measure.cjs --counts` counts them
(nvl-t853 checks this table against it).

| Side            | One resource (5 routes; `bikes`) | Shared (ping, setup) | Entry, 50 routes  | Entry, 200 routes | The application, 50 routes | The application, 200 routes |
| --------------- | -------------------------------- | -------------------- | ----------------- | ----------------- | -------------------------- | --------------------------- |
| Leyyo           | 7 files, 150 lines               | 5 files, 44 lines    | 1 file, 15 lines  | 1 file, 45 lines  | 76 files, 1,559 lines      | 286 files, 6,089 lines      |
| NestJS, Express | 6 files, 94 lines                | 1 file, 8 lines      | 2 files, 34 lines | 2 files, 94 lines | 63 files, 988 lines        | 243 files, 3,928 lines      |
| NestJS, Fastify | 6 files, 94 lines                | 1 file, 8 lines      | 2 files, 35 lines | 2 files, 95 lines | 63 files, 989 lines        | 243 files, 3,929 lines      |

- **A resource.** Leyyo: the record (an interface), four DTOs (the answer, the new record, the id
  in the path, the change), the service and the controller, whose five routes each name their
  input and output (`@Input`, `@Output`, `@Throws`): 150 lines. NestJS: the entity, two DTOs
  (`UpdateBikeDto` is one line of `PartialType`), the service, the controller and the module: 94
  lines; the parameters of a handler say where its input comes from (`@Param('id')`, `@Body()`),
  and nothing declares the answer. NestJS writes about a third less here; what Leyyo's extra lines
  buy (the answer cast to its DTO, the API description, the client) is `workspaces/output-routes`,
  `workspaces/api-docs` and `workspaces/sdk`, not this topic.
- **The entry.** Leyyo's entry imports each controller, one line a resource; NestJS's application
  module imports each resource module and lists it, two lines a resource. From Express to Fastify
  is one line more in the entry and nothing else.
- **Shared.** Leyyo has the package guard, the namespace, the config class of the port and the
  setup that attaches the server (four files) beside the ping controller; NestJS has the
  ping controller, the port is read in the entry.
- **The bundle** is not counted above: `commands/bundle.cjs`, one esbuild call per entry on both
  sides (see "What bundling takes").

## Results

RESULTS-PENDING

### What the numbers say

RESULTS-PENDING

### What the numbers do not say

- **A resource here is small and brings no package.** A real area imports a database client, a
  mail library, an SDK; their loading dwarfs what the framework does with 150 more routes. That is
  measured in `workspaces/lazy` (five areas) and `workspaces/lazy-curve` (twenty areas, eager and
  lazy), not here.
- **The file cache is warm.** One start per row is thrown away before the runs, so "cold" means a
  new process, not a new machine: the first start after a deployment, when the files come from the
  disk or the image layer, is slower on every row, and the more so the more files a row reads
  (the `tsc` rows read hundreds to over a thousand files, a Leyyo bundle one).
- **One machine, all its cores.** A pod with a quarter of a CPU starts several times slower on
  both sides; the ratio between the rows may hold or not, it was not measured.
- **The first answer is `/ping`.** A readiness probe that waits for a database is not in it.
- **RSS** moves with what else the machine does (see `workspaces/footprint`); the heap after a
  full collection is the steadier number.
- **Leyyo's decorators are rewritten by `tsc`** (Node.js does not run standard decorators yet), so
  its built files are larger than they will be once it does; NestJS's legacy decorators are small
  calls of `__decorate`.

## Where NestJS is ahead or equal

- **Less to write.** A resource is 6 files and 94 lines against 7 files and 150 lines; the
  200-route application 3,928 lines against 6,089 (nvl-t853).
- **Equal: the routes.** Every route answers at both sizes, as built and bundled, on both sides
  (nvl-t839 to nvl-t844).
- **Equal: what 150 more routes load.** The files of the 30 more resources and not one package
  file more, on both sides (nvl-t846).
- **Equal: a bundle needs something beside it.** Leyyo's the assets of its packages, NestJS's
  class-validator and class-transformer (nvl-t842, nvl-t843).
- **Equal: the heap is bounded.** At 200 routes under twice the heap at 50, and calling every
  route once adds less than half, on every row (nvl-t848, nvl-t849).
- The timed rows: RESULTS-PENDING

## Not measured

- **Other bundlers.** `nest build --builder webpack` and `--builder rspack --bundle-dependencies`
  of the NestJS CLI need webpack or rspack, which the repository does not install; only esbuild
  into one file, as in nvl-9. No minified bundle, no code splitting.
- **Other compilers.** `nest build --builder swc`, and Leyyo built by esbuild instead of `tsc`.
- **Start-up helpers of Node.js**: the compile cache (`NODE_COMPILE_CACHE`,
  `module.enableCompileCache()`) and a start-up snapshot (`--snapshot-blob`), on either side.
- **A first start with a cold file cache**, a container with a CPU limit, Linux (the runs are on
  macOS arm64), a serverless function (nvl-75).
- **NestJS with its logger off or reduced** (`logger: false`, `['error', 'warn']`): the rows log
  as `NestFactory.create` does by default, a line per module, controller and route (nvl-t850),
  thrown away in the timing pass.
- **Lazy loading** (nvl-9, nvl-68) and **throughput** (common-78) are other topics.
- **More than 200 routes**, and resources with more fields, nested DTOs or guards.
