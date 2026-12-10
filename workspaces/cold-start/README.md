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
node workspaces/cold-start/commands/measure.cjs          # the measurement, about 2 minutes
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
The measurement of 2026-12-10 ("Results") ran on `@leyyo/core` 2.0.168, `@leyyo/server` 2.0.78,
`@leyyo/server-node` 2.0.23, `@leyyo/common-http` 2.0.67, `@leyyo/security` 2.0.34 and
`@leyyo/build` 2.0.60; every other version as above.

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
nvl-t854). The real run takes about 2 minutes (the two builds, then 372 processes); nothing else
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

Measured on 2026-12-10: Node.js 24.22.1, darwin arm64, Apple M3 Max; `@leyyo/core` 2.0.168, `@leyyo/server` 2.0.78, `@leyyo/server-node` 2.0.23; `@nestjs/core` 12.6.3 on Express 5.3.0 and on Fastify 5.12.8, class-validator 0.15.1; TypeScript 6.0.3, esbuild 0.28.2; 20 fresh processes per row for the times and the RSS, 10 more for the heap, the modules and the output; median (min–max), a single value when every run gave the same. Every run: `results/cold-start-2026-12-10.json`. The run took 124 s. The machine was not idle: its load average was about 6 on 16 cores at the start and at the end of the run. Every start is 11 to 15% longer than in the run of 2026-12-04 (`results/cold-start-2026-12-04.json`; Node.js alone 25 ms against 22 ms), on Leyyo and on NestJS alike; that run had one Leyyo start of 245 ms in the row of the bundle at 200 routes, and the measurement was repeated for it.

#### Process start to the first answer

| Row                             | 50 routes        | 200 routes       | 200 against 50 (medians) | Per route more |
| ------------------------------- | ---------------- | ---------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 183 ms (176–201) | 281 ms (264–303) | +98 ms                   | +654 µs        |
| Leyyo, esbuild bundle           | 148 ms (144–163) | 213 ms (206–237) | +65 ms                   | +434 µs        |
| NestJS, Express, `tsc` output   | 245 ms (238–283) | 284 ms (272–331) | +38 ms                   | +255 µs        |
| NestJS, Express, esbuild bundle | 171 ms (165–180) | 190 ms (184–201) | +19 ms                   | +124 µs        |
| NestJS, Fastify, `tsc` output   | 282 ms (268–497) | 327 ms (319–348) | +45 ms                   | +301 µs        |
| NestJS, Fastify, esbuild bundle | 196 ms (192–214) | 225 ms (218–258) | +29 ms                   | +195 µs        |

Node.js alone (`node -e ""`, the spawn to the exit): 25 ms (23–28).

#### RSS at the first answer (`ps`)

| Row                             | 50 routes        | 200 routes       | 200 against 50 (medians) | Per route more |
| ------------------------------- | ---------------- | ---------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 114 MB (109–117) | 139 MB (137–142) | +25 MB                   | +171.9 KB      |
| Leyyo, esbuild bundle           | 116 MB (113–118) | 140 MB (136–142) | +24 MB                   | +163.1 KB      |
| NestJS, Express, `tsc` output   | 118 MB (114–121) | 128 MB (126–130) | +10 MB                   | +71.0 KB       |
| NestJS, Express, esbuild bundle | 114 MB (111–117) | 126 MB (122–129) | +12 MB                   | +84.6 KB       |
| NestJS, Fastify, `tsc` output   | 124 MB (122–126) | 143 MB (141–147) | +19 MB                   | +129.4 KB      |
| NestJS, Fastify, esbuild bundle | 126 MB (120–128) | 140 MB (136–146) | +14 MB                   | +94.7 KB       |

#### Heap after the start, after `gc()`

| Row                             | 50 routes | 200 routes          | 200 against 50 (medians) | Per route more |
| ------------------------------- | --------- | ------------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 18.7 MB   | 25.7 MB (25.7–25.8) | +7.1 MB                  | +48.3 KB       |
| Leyyo, esbuild bundle           | 15.0 MB   | 20.3 MB (20.3–20.4) | +5.3 MB                  | +36.3 KB       |
| NestJS, Express, `tsc` output   | 23.0 MB   | 26.5 MB             | +3.4 MB                  | +23.5 KB       |
| NestJS, Express, esbuild bundle | 19.5 MB   | 22.1 MB (22.1–22.2) | +2.6 MB                  | +17.9 KB       |
| NestJS, Fastify, `tsc` output   | 27.0 MB   | 31.1 MB (31.0–31.2) | +4.1 MB                  | +28.0 KB       |
| NestJS, Fastify, esbuild bundle | 20.8 MB   | 24.2 MB             | +3.4 MB                  | +23.1 KB       |

#### Heap after every route answered once, after `gc()`

| Row                             | 50 routes | 200 routes          | 200 against 50 (medians) | Per route more |
| ------------------------------- | --------- | ------------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 19.9 MB   | 28.0 MB (27.9–28.0) | +8.1 MB                  | +55.4 KB       |
| Leyyo, esbuild bundle           | 16.2 MB   | 22.6 MB             | +6.4 MB                  | +43.5 KB       |
| NestJS, Express, `tsc` output   | 24.2 MB   | 28.0 MB             | +3.8 MB                  | +26.2 KB       |
| NestJS, Express, esbuild bundle | 20.6 MB   | 23.6 MB             | +3.0 MB                  | +20.6 KB       |
| NestJS, Fastify, `tsc` output   | 27.7 MB   | 32.1 MB             | +4.4 MB                  | +30.0 KB       |
| NestJS, Fastify, esbuild bundle | 21.6 MB   | 25.2 MB             | +3.6 MB                  | +24.7 KB       |

#### First `POST /bikes`

| Row                             | 50 routes        | 200 routes       | 200 against 50 (medians) | Per route more |
| ------------------------------- | ---------------- | ---------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 2.1 ms (1.8–2.7) | 2.1 ms (1.5–2.5) | −0.0 ms                  | −0 µs          |
| Leyyo, esbuild bundle           | 1.9 ms (1.7–2.5) | 2.0 ms (1.5–4.0) | +0.1 ms                  | +0 µs          |
| NestJS, Express, `tsc` output   | 5.6 ms (5.1–6.5) | 5.7 ms (5.1–6.2) | +0.1 ms                  | +1 µs          |
| NestJS, Express, esbuild bundle | 4.4 ms (3.8–4.8) | 4.5 ms (3.9–5.2) | +0.0 ms                  | +0 µs          |
| NestJS, Fastify, `tsc` output   | 3.0 ms (2.5–3.3) | 3.0 ms (2.6–4.4) | +0.1 ms                  | +0 µs          |
| NestJS, Fastify, esbuild bundle | 3.1 ms (2.8–3.3) | 3.0 ms (2.7–3.5) | −0.1 ms                  | −1 µs          |

#### First `GET` of every list (10 or 40 requests)

| Row                             | 50 routes         | 200 routes          | 200 against 50 (medians) | Per route more |
| ------------------------------- | ----------------- | ------------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 9.2 ms (8.3–11.7) | 29.8 ms (25.9–53.3) | +20.5 ms                 | +137 µs        |
| Leyyo, esbuild bundle           | 9.6 ms (8.4–12.6) | 29.5 ms (25.8–40.8) | +19.9 ms                 | +133 µs        |
| NestJS, Express, `tsc` output   | 5.4 ms (4.2–9.7)  | 17.2 ms (14.1–20.2) | +11.8 ms                 | +78 µs         |
| NestJS, Express, esbuild bundle | 5.4 ms (4.0–7.2)  | 15.8 ms (13.1–19.3) | +10.4 ms                 | +69 µs         |
| NestJS, Fastify, `tsc` output   | 3.9 ms (3.3–5.1)  | 11.3 ms (10.1–14.5) | +7.4 ms                  | +50 µs         |
| NestJS, Fastify, esbuild bundle | 4.2 ms (3.3–14.3) | 11.4 ms (10.0–14.1) | +7.2 ms                  | +48 µs         |

#### Modules loaded at the start, and what the process wrote by its first answer

| Row                             | Modules, 50 routes (own + packages) | Modules, 200 routes (own + packages) | Packages loaded | Output, 50 routes | Output, 200 routes |
| ------------------------------- | ----------------------------------- | ------------------------------------ | --------------- | ----------------- | ------------------ |
| Leyyo, `tsc` output             | 205 (66 + 139)                      | 385 (246 + 139)                      | 8               | 4 lines, 1.0 KB   | 4 lines, 1.0 KB    |
| Leyyo, esbuild bundle           | 1 (1 + 0)                           | 1 (1 + 0)                            | 0               | 4 lines, 1.0 KB   | 4 lines, 1.0 KB    |
| NestJS, Express, `tsc` output   | 1,125 (63 + 1,062)                  | 1,305 (243 + 1,062)                  | 85              | 75 lines, 7.5 KB  | 285 lines, 28.5 KB |
| NestJS, Express, esbuild bundle | 356 (1 + 355)                       | 356 (1 + 355)                        | 4               | 75 lines, 7.5 KB  | 285 lines, 28.5 KB |
| NestJS, Fastify, `tsc` output   | 1,394 (63 + 1,331)                  | 1,574 (243 + 1,331)                  | 47              | 75 lines, 7.5 KB  | 285 lines, 28.5 KB |
| NestJS, Fastify, esbuild bundle | 356 (1 + 355)                       | 356 (1 + 355)                        | 4               | 75 lines, 7.5 KB  | 285 lines, 28.5 KB |

#### Like with like

(Nest − Leyyo) / Nest of the medians: positive when Leyyo is lower, negative when NestJS is; "equal" where the min–max ranges of the two rows overlap (`workspaces/lazy/commands/stats.cjs`).

| Leyyo against NestJS, Express                      | `tsc` output, 50 routes   | `tsc` output, 200 routes | Bundle, 50 routes     | Bundle, 200 routes      |
| -------------------------------------------------- | ------------------------- | ------------------------ | --------------------- | ----------------------- |
| Process start to the first answer                  | +26% (+15 to +38)         | equal (+1%, −12 to +20)  | +14% (+1 to +20)      | −12% (−29 to −3)        |
| RSS at the first answer (`ps`)                     | equal (+3%, −3 to +10)    | −9% (−13 to −5)          | equal (−2%, −7 to +4) | −11% (−17 to −6)        |
| Heap after the start, after `gc()`                 | +19%                      | +3%                      | +23%                  | +8%                     |
| Heap after every route answered once, after `gc()` | +18%                      | equal (+0%, −0 to +0)    | +21%                  | +4%                     |
| First `POST /bikes`                                | +63% (+47 to +73)         | +64% (+51 to +76)        | +56% (+34 to +64)     | equal (+55%, −4 to +71) |
| First `GET` of every list (10 or 40 requests)      | equal (−71%, −181 to +14) | −73% (−279 to −28)       | −78% (−213 to −18)    | −87% (−211 to −34)      |

| Leyyo against NestJS, Fastify                      | `tsc` output, 50 routes | `tsc` output, 200 routes | Bundle, 50 routes          | Bundle, 200 routes       |
| -------------------------------------------------- | ----------------------- | ------------------------ | -------------------------- | ------------------------ |
| Process start to the first answer                  | +35% (+25 to +65)       | +14% (+5 to +24)         | +25% (+15 to +33)          | equal (+5%, −9 to +20)   |
| RSS at the first answer (`ps`)                     | +8% (+4 to +14)         | equal (+3%, −1 to +7)    | +8% (+2 to +12)            | equal (−0%, −5 to +7)    |
| Heap after the start, after `gc()`                 | +31%                    | +17%                     | +28%                       | +16%                     |
| Heap after every route answered once, after `gc()` | +28%                    | +13%                     | +25%                       | +10%                     |
| First `POST /bikes`                                | equal (+30%, −5 to +45) | +32% (+4 to +67)         | +38% (+10 to +48)          | equal (+33%, −48 to +57) |
| First `GET` of every list (10 or 40 requests)      | −140% (−251 to −63)     | −163% (−429 to −79)      | equal (−130%, −278 to +41) | −158% (−308 to −83)      |

#### What is deployed

| Side            | Production packages | `node_modules`         | `dist/` (both sizes, with source maps) | Bundle, 50 routes | Bundle, 200 routes |
| --------------- | ------------------- | ---------------------- | -------------------------------------- | ----------------- | ------------------ |
| Leyyo           | 29                  | 8.1 MB (1,034 files)   | 1.9 MB (576 files)                     | 2.01 MB           | 2.83 MB            |
| NestJS, Express | 164                 | 38.2 MB (10,300 files) | 0.5 MB (494 files)                     | 2.82 MB           | 3.03 MB            |
| NestJS, Fastify | 164                 | 38.2 MB (10,300 files) | 0.5 MB (494 files)                     | 5.16 MB           | 5.37 MB            |

Beside its bundles Leyyo deploys the assets of its packages (`leyyo-build assets`): 0.1 MB (72 files). NestJS deploys the packages left out of its bundles, class-validator and class-transformer with theirs (@types/validator@13.15.10, class-transformer@0.5.1, class-validator@0.15.1, libphonenumber-js@1.13.17, validator@13.15.35): 16.4 MB (2,603 files). The NestJS installation is one for both platforms (Express and Fastify are both dependencies of the application).

The files and lines each side writes, which the command prints as its last table, are the table
of "What each side writes" above.

### What the numbers say

- **Process start to the first answer, 50 routes: Leyyo is lower on every row.** As `tsc` builds
  it 183 ms against 245 ms on Express (62 ms, 26%) and 282 ms on Fastify (99 ms, 35%); bundled 148
  ms against 171 ms (23 ms, 14%) and 196 ms (48 ms, 25%). Node.js alone takes 25 ms of each.
- **At 200 routes as built: equal with Express, Leyyo lower than Fastify.** 281 ms (264–303)
  against 284 ms (272–331) on Express: equal. Against Fastify's 327 ms (319–348) Leyyo is 46 ms
  lower (14%), and the ranges do not overlap.
- **At 200 routes bundled: NestJS on Express is lower, Fastify equal.** Express is at 190 ms
  (184–201) against Leyyo's 213 ms (206–237): 23 ms, 12%, NestJS lower, and every one of Leyyo's
  20 starts is slower than the slowest of Express. The row was repeated because the run of
  2026-12-04 had one Leyyo start of 245 ms in it; now 19 of the 20 starts are between 206 and 218
  ms and one is 237 ms, and the verdict is the same as then, 12% for Express. Fastify at 225 ms
  (218–258) is equal (Leyyo's median 12 ms lower, the ranges overlap).
- **A route costs Leyyo more at the start.** 150 more routes add 98 ms to Leyyo as built and 65 ms
  bundled, 38 ms and 19 ms to NestJS on Express, 45 ms and 29 ms on Fastify: 654 µs and 434 µs a
  route against 255 µs and 124 µs (Express) and 301 µs and 195 µs (Fastify), 2.2 to 3.5 times as
  much. Leyyo's lead at 50 routes is what the framework and its packages cost less (139 package
  files of 8 packages against 1,062 of 85 and 1,331 of 47); against Express it is used up at about
  200 routes as built and before 200 routes bundled, against Fastify at about 200 routes bundled
  and not yet at 200 routes as built. Only two sizes were measured, so nothing here says the cost
  is linear in between or beyond.
- **Bundling shortens every start, NestJS's more.** 35 ms and 68 ms on Leyyo (50 and 200 routes),
  74 ms and 94 ms on Express, 86 ms and 102 ms on Fastify: NestJS has more files to stop reading
  (1,125 modules become 356, Leyyo's 205 become one).
- **RSS: within 14 MB of each other on Express, either way.** At 50 routes equal with Express (114
  MB and 116 MB against 118 MB and 114 MB) and 10 MB (8%) under Fastify (124 MB, 126 MB); at 200
  routes 11 MB and 14 MB (9%, 11%) over Express (139 MB and 140 MB against 128 MB and 126 MB,
  NestJS lower) and equal with Fastify (143 MB, 140 MB). A route adds 172 KB and 163 KB of RSS on
  Leyyo, 71 KB and 85 KB on Express, 129 KB and 95 KB on Fastify.
- **Heap after the start: Leyyo is lower in every cell, by less at 200 routes.** At 50 routes 18.7
  MB against 23.0 MB (Express) and 27.0 MB (Fastify) as built, 15.0 MB against 19.5 MB and 20.8 MB
  bundled: 4.3 to 8.3 MB less (19 to 31%). At 200 routes 25.7 MB against 26.5 MB and 31.1 MB, 20.3
  MB against 22.1 MB and 24.2 MB: 0.8 MB (3%) and 1.8 MB (8%) less than Express, 5.4 MB and 3.9 MB
  (17%, 16%) less than Fastify. A route keeps 48.3 KB and 36.3 KB of heap on Leyyo, 23.5 KB and
  17.9 KB on Express, 28.0 KB and 23.1 KB on Fastify: 1.6 to 2.1 times as much on Leyyo.
- **Heap after every route answered once.** The same picture: Leyyo 4.3 to 7.8 MB lower at 50
  routes (18 to 28%); at 200 routes equal with Express as built (28.0 MB on both), 1.0 MB (4%)
  lower bundled, 4.1 MB and 2.6 MB (13%, 10%) lower than Fastify. Calling every route once adds
  1.2 MB at 50 routes and 2.3 MB at 200 on Leyyo, 1.1 to 1.2 MB and 1.5 MB on Express, 0.7 to 0.8
  MB and 1.0 MB on Fastify.
- **First `POST /bikes`: Leyyo's median is lower in every cell, by 0.9 to 3.6 ms; three of the
  eight cells are equal by their ranges.** 1.9 to 2.1 ms on Leyyo, 4.4 to 5.7 ms on Express (2.5
  to 3.6 ms more, Leyyo 55 to 64% lower), 3.0 to 3.1 ms on Fastify (0.9 to 1.2 ms more, 30 to
  38%). Equal, since the ranges overlap: the `tsc` output at 50 routes against Fastify (Leyyo's
  slowest 2.7 ms, Fastify's fastest 2.5 ms), and the bundle at 200 routes against Express and
  against Fastify, where one Leyyo request of 4.0 ms (the other 19 are at most 2.4 ms) reaches
  Express's fastest of 3.9 ms. The number of routes does not change it on any row. It is paid once
  per process.
- **First `GET` of every list: NestJS is lower.** Ten lists take 9.2 ms and 9.6 ms on Leyyo, 5.4
  ms and 5.4 ms on Express, 3.9 ms and 4.2 ms on Fastify; forty lists 29.8 ms and 29.5 ms against
  17.2 ms and 15.8 ms and against 11.3 ms and 11.4 ms. Leyyo takes 1.7 to 1.9 times Express's time
  (equal for the `tsc` output at 50 routes, where the ranges overlap) and 2.3 to 2.6 times
  Fastify's (equal for the bundle at 50 routes, where one Fastify run of 14.3 ms overlaps Leyyo's
  range; its other 19 are at most 5.0 ms): 0.74 to 0.96 ms for the first call of a list against
  0.40 to 0.54 ms and 0.28 to 0.42 ms, 4 to 5 ms more over ten lists and 13 to 19 ms more over
  forty, once per process. The two lists are not the same work (Leyyo's reads a `PageQuery` and
  answers a page, NestJS's returns the array, see "The rows"); what part of the difference that is
  was not measured.
- **Start and first calls together.** At 200 routes as built, the start, the first `POST` and the
  forty first lists sum to about 313 ms on Leyyo, 307 ms on Express and 341 ms on Fastify (medians
  added, not a measured row); bundled about 245 ms, 210 ms and 239 ms: Express lower than Leyyo in
  both, Fastify higher as built and 5 ms lower bundled.
- **Modules and output.** A start of the `tsc` output loads 205 and 385 files on Leyyo, 1,125 and
  1,305 on Express, 1,394 and 1,574 on Fastify; a Leyyo bundle is one module, a NestJS bundle 356
  (itself and 355 files of the four packages beside it). Leyyo writes 4 lines (1.0 KB) at both
  sizes, NestJS 75 lines (7.5 KB) and 285 lines (28.5 KB).
- **What is deployed.** Leyyo installs 29 production packages in 8.1 MB, NestJS 164 in 38.2 MB
  (Express and Fastify together). Leyyo's `dist/` is larger, 1.9 MB against 0.5 MB, and its bundle
  grows more with the routes: 2.01 MB to 2.83 MB (about 5.5 KB a route) against 2.82 MB to 3.03 MB
  on Express and 5.16 MB to 5.37 MB on Fastify (about 1.4 KB a route). Beside the bundle Leyyo
  deploys 0.1 MB of assets, NestJS 16.4 MB of class-validator, class-transformer and theirs.
- **Single runs apart from the others.** One Fastify start of 497 ms (`tsc` output, 50 routes; the
  other 19 are at most 296 ms), one Leyyo pass over the forty lists of 53.3 ms (`tsc` output; the
  others at most 37.9 ms), and the two named above (the 4.0 ms `POST`, the 14.3 ms of ten lists).
  The medians do not move with them; the ranges, and so three "equal" cells, do.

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
- **Ahead: what a route costs at the start.** 255 µs and 124 µs a route on Express and 301 µs and
  195 µs on Fastify (as built, bundled) against Leyyo's 654 µs and 434 µs; in RSS 71 KB and 85 KB
  (Express) and 129 KB and 95 KB (Fastify) against 172 KB and 163 KB; in heap after the start 23.5
  KB and 17.9 KB (Express) and 28.0 KB and 23.1 KB (Fastify) against 48.3 KB and 36.3 KB.
- **Ahead: the bundle at 200 routes on Express.** 190 ms (184–201) against Leyyo's 213 ms
  (206–237), 23 ms, 12%; the ranges do not overlap. With the first `POST` and the forty first
  lists added, about 210 ms against 245 ms.
- **Ahead: RSS at 200 routes on Express.** 128 MB and 126 MB against 139 MB and 140 MB, as built
  and bundled (9%, 11%).
- **Ahead: the first `GET` of the lists.** Forty lists in 17.2 ms and 15.8 ms on Express and 11.3
  ms and 11.4 ms on Fastify against Leyyo's 29.8 ms and 29.5 ms; ten lists in 5.4 ms and 5.4 ms
  and in 3.9 ms and 4.2 ms against 9.2 ms and 9.6 ms (equal by the ranges in two of the eight
  cells: the `tsc` output at 50 routes against Express, the bundle at 50 routes against Fastify).
- **Ahead: what bundling gains, and the size of `dist/`.** Bundling takes 74 to 102 ms off a
  NestJS start and 35 to 68 ms off Leyyo's; `dist/` is 0.5 MB against 1.9 MB, and 150 more routes
  add 0.21 MB to a NestJS bundle and 0.82 MB to Leyyo's.
- **Equal: the start at 200 routes as built against Express** (281 ms against 284 ms, ranges
  overlapping) and bundled against Fastify (213 ms against 225 ms, ranges overlapping).
- **Equal: RSS** at 50 routes against Express and at 200 routes against Fastify; **the heap after
  every route answered once** at 200 routes as built against Express (28.0 MB on both); **the
  first `POST`** in three cells, where the ranges overlap (the `tsc` output at 50 routes against
  Fastify, the bundle at 200 routes against Express and against Fastify).
- **Leyyo ahead, for the record:** the start at 50 routes (62 ms and 23 ms under Express, 99 ms
  and 48 ms under Fastify) and at 200 routes as built against Fastify (46 ms), the heap after the
  start in every cell (0.8 to 8.3 MB), the first `POST` in the other five cells (0.9 to 3.6 ms).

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
