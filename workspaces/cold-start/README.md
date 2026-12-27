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
The measurement of 2026-12-12 ("Results") ran on `@leyyo/core` 2.0.216, `@leyyo/server` 2.0.105,
`@leyyo/server-node` 2.0.27, `@leyyo/common-http` 2.0.74, `@leyyo/security` 2.0.35 and
`@leyyo/build` 2.0.62; every other version as above.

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
| Leyyo           | 7 files, 150 lines               | 4 files, 31 lines    | 1 file, 15 lines  | 1 file, 45 lines  | 75 files, 1,546 lines      | 285 files, 6,076 lines      |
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

Measured on 2026-12-12: Node.js 24.22.1, darwin arm64, Apple M3 Max; `@leyyo/core` 2.0.216, `@leyyo/server` 2.0.105, `@leyyo/server-node` 2.0.27, `@leyyo/common-http` 2.0.74, `@leyyo/security` 2.0.35, `@leyyo/build` 2.0.62; `@nestjs/core` 12.6.3 on Express 5.3.0 and on Fastify 5.12.8, class-validator 0.15.1; TypeScript 6.0.3, esbuild 0.28.2; 20 fresh processes per row for the times and the RSS, 10 more for the heap, the modules and the output; median (min–max), a single value when every run gave the same. Every run: `results/cold-start-2026-12-12.json`. The run took 102 s, from 13:55 to 13:57 local time, on power, alone: it followed the first minute of `workspaces/first-minute`, whose processes had left a load average of 8.08 at its start, and the load average was 4.01 at its end, on 16 cores. The run of 2026-12-10 (`@leyyo/core` 2.0.175, `@leyyo/server` 2.0.86, `results/cold-start-2026-12-10.json`) is compared in the last but one point of "What the numbers say".

#### Process start to the first answer

| Row                             | 50 routes        | 200 routes       | 200 against 50 (medians) | Per route more |
| ------------------------------- | ---------------- | ---------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 146 ms (142–152) | 206 ms (202–210) | +60 ms                   | +397 µs        |
| Leyyo, esbuild bundle           | 118 ms (114–131) | 153 ms (148–228) | +35 ms                   | +234 µs        |
| NestJS, Express, `tsc` output   | 198 ms (195–262) | 230 ms (224–327) | +32 ms                   | +212 µs        |
| NestJS, Express, esbuild bundle | 142 ms (140–157) | 158 ms (155–170) | +16 ms                   | +108 µs        |
| NestJS, Fastify, `tsc` output   | 230 ms (223–265) | 267 ms (259–286) | +36 ms                   | +243 µs        |
| NestJS, Fastify, esbuild bundle | 166 ms (161–195) | 188 ms (184–219) | +23 ms                   | +152 µs        |

Node.js alone (`node -e ""`, the spawn to the exit): 21 ms (19–27).

Both sides are built as ES modules (`"type": "module"`); a resource is 7 files on Leyyo (the
record, the service, the controller and four DTOs) and 6 on NestJS (the module, the service, the
controller and three in `dto` and `entities`). In a profile of `main-50` against `main-200` by
Leyyo's developer, about half of Leyyo's cost per route is Node.js loading and compiling those
files, about a third running their decorators and the rest the mount. So the `tsc` rows measure
the application as each side builds it, files included; the bundled rows take the loading of the
files out and are the closer measure of what the framework itself costs per route (234 against
108 and 152 µs).

#### RSS at the first answer (`ps`)

| Row                             | 50 routes        | 200 routes       | 200 against 50 (medians) | Per route more |
| ------------------------------- | ---------------- | ---------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 111 MB (108–115) | 134 MB (133–136) | +24 MB                   | +160.9 KB      |
| Leyyo, esbuild bundle           | 108 MB (106–112) | 126 MB (124–134) | +18 MB                   | +125.2 KB      |
| NestJS, Express, `tsc` output   | 113 MB (111–118) | 123 MB (121–131) | +10 MB                   | +69.5 KB       |
| NestJS, Express, esbuild bundle | 109 MB (105–114) | 121 MB (119–126) | +12 MB                   | +80.9 KB       |
| NestJS, Fastify, `tsc` output   | 120 MB (118–124) | 138 MB (135–143) | +18 MB                   | +120.4 KB      |
| NestJS, Fastify, esbuild bundle | 119 MB (117–123) | 135 MB (132–142) | +16 MB                   | +109.0 KB      |

#### Heap after the start, after `gc()`

| Row                             | 50 routes | 200 routes          | 200 against 50 (medians) | Per route more |
| ------------------------------- | --------- | ------------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 19.9 MB   | 27.1 MB             | +7.2 MB                  | +49.4 KB       |
| Leyyo, esbuild bundle           | 15.4 MB   | 21.0 MB             | +5.6 MB                  | +38.0 KB       |
| NestJS, Express, `tsc` output   | 23.0 MB   | 26.5 MB             | +3.4 MB                  | +23.5 KB       |
| NestJS, Express, esbuild bundle | 19.5 MB   | 22.1 MB             | +2.6 MB                  | +17.9 KB       |
| NestJS, Fastify, `tsc` output   | 27.0 MB   | 31.1 MB (31.0–31.2) | +4.1 MB                  | +28.0 KB       |
| NestJS, Fastify, esbuild bundle | 20.8 MB   | 24.2 MB             | +3.4 MB                  | +23.1 KB       |

#### Heap after every route answered once, after `gc()`

| Row                             | 50 routes | 200 routes | 200 against 50 (medians) | Per route more |
| ------------------------------- | --------- | ---------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 21.2 MB   | 29.5 MB    | +8.3 MB                  | +56.9 KB       |
| Leyyo, esbuild bundle           | 16.7 MB   | 23.3 MB    | +6.6 MB                  | +45.3 KB       |
| NestJS, Express, `tsc` output   | 24.2 MB   | 28.0 MB    | +3.8 MB                  | +26.2 KB       |
| NestJS, Express, esbuild bundle | 20.6 MB   | 23.6 MB    | +3.0 MB                  | +20.6 KB       |
| NestJS, Fastify, `tsc` output   | 27.7 MB   | 32.1 MB    | +4.4 MB                  | +30.0 KB       |
| NestJS, Fastify, esbuild bundle | 21.6 MB   | 25.2 MB    | +3.6 MB                  | +24.7 KB       |

#### First `POST /bikes`

| Row                             | 50 routes        | 200 routes       | 200 against 50 (medians) | Per route more |
| ------------------------------- | ---------------- | ---------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 1.8 ms (1.6–1.8) | 1.6 ms (1.5–1.8) | −0.2 ms                  | −1 µs          |
| Leyyo, esbuild bundle           | 1.6 ms (1.5–1.7) | 1.6 ms (1.5–2.7) | +0.0 ms                  | +0 µs          |
| NestJS, Express, `tsc` output   | 4.4 ms (4.2–5.6) | 4.4 ms (4.3–6.4) | +0.0 ms                  | +0 µs          |
| NestJS, Express, esbuild bundle | 3.4 ms (3.3–4.4) | 3.4 ms (3.3–4.7) | +0.0 ms                  | +0 µs          |
| NestJS, Fastify, `tsc` output   | 2.3 ms (2.2–2.8) | 2.3 ms (2.2–2.8) | +0.0 ms                  | +0 µs          |
| NestJS, Fastify, esbuild bundle | 2.3 ms (2.2–2.5) | 2.4 ms (2.3–3.2) | +0.1 ms                  | +0 µs          |

#### First `GET` of every list (10 or 40 requests)

| Row                             | 50 routes        | 200 routes          | 200 against 50 (medians) | Per route more |
| ------------------------------- | ---------------- | ------------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 6.5 ms (6.1–6.8) | 19.0 ms (18.4–24.7) | +12.5 ms                 | +83 µs         |
| Leyyo, esbuild bundle           | 6.4 ms (5.4–7.4) | 19.3 ms (17.9–23.4) | +12.9 ms                 | +86 µs         |
| NestJS, Express, `tsc` output   | 4.5 ms (4.1–5.3) | 15.0 ms (13.7–16.2) | +10.5 ms                 | +70 µs         |
| NestJS, Express, esbuild bundle | 4.4 ms (3.8–4.8) | 14.3 ms (13.3–17.1) | +9.9 ms                  | +66 µs         |
| NestJS, Fastify, `tsc` output   | 3.8 ms (3.5–4.8) | 11.4 ms (10.3–13.6) | +7.6 ms                  | +51 µs         |
| NestJS, Fastify, esbuild bundle | 3.7 ms (3.3–4.0) | 11.4 ms (9.6–15.7)  | +7.7 ms                  | +51 µs         |

#### Modules loaded at the start, and what the process wrote by its first answer

| Row                             | Modules, 50 routes (own + packages) | Modules, 200 routes (own + packages) | Packages loaded | Output, 50 routes | Output, 200 routes |
| ------------------------------- | ----------------------------------- | ------------------------------------ | --------------- | ----------------- | ------------------ |
| Leyyo, `tsc` output             | 211 (66 + 145)                      | 391 (246 + 145)                      | 8               | 4 lines, 1.0 KB   | 4 lines, 1.0 KB    |
| Leyyo, esbuild bundle           | 1 (1 + 0)                           | 1 (1 + 0)                            | 0               | 4 lines, 1.0 KB   | 4 lines, 1.0 KB    |
| NestJS, Express, `tsc` output   | 1,125 (63 + 1,062)                  | 1,305 (243 + 1,062)                  | 85              | 75 lines, 7.4 KB  | 285 lines, 28.2 KB |
| NestJS, Express, esbuild bundle | 356 (1 + 355)                       | 356 (1 + 355)                        | 4               | 75 lines, 7.4 KB  | 285 lines, 28.2 KB |
| NestJS, Fastify, `tsc` output   | 1,394 (63 + 1,331)                  | 1,574 (243 + 1,331)                  | 47              | 75 lines, 7.4 KB  | 285 lines, 28.2 KB |
| NestJS, Fastify, esbuild bundle | 356 (1 + 355)                       | 356 (1 + 355)                        | 4               | 75 lines, 7.4 KB  | 285 lines, 28.2 KB |

#### Like with like

(Nest − Leyyo) / Nest of the medians: positive when Leyyo is lower, negative when NestJS is; "equal" where the min–max ranges of the two rows overlap (`workspaces/lazy/commands/stats.cjs`).

| Leyyo against NestJS, Express                      | `tsc` output, 50 routes | `tsc` output, 200 routes | Bundle, 50 routes     | Bundle, 200 routes      |
| -------------------------------------------------- | ----------------------- | ------------------------ | --------------------- | ----------------------- |
| Process start to the first answer                  | +26% (+22 to +46)       | +11% (+7 to +38)         | +17% (+6 to +27)      | equal (+4%, −47 to +13) |
| RSS at the first answer (`ps`)                     | equal (+2%, −3 to +8)   | −9% (−12 to −1)          | equal (+1%, −7 to +7) | equal (−4%, −12 to +2)  |
| Heap after the start, after `gc()`                 | +13% (+13 to +14)       | −3%                      | +21%                  | +5%                     |
| Heap after every route answered once, after `gc()` | +12% (+12 to +13)       | −5%                      | +19%                  | +1%                     |
| First `POST /bikes`                                | +59% (+57 to +72)       | +64% (+58 to +76)        | +54% (+47 to +67)     | +53% (+17 to +68)       |
| First `GET` of every list (10 or 40 requests)      | −44% (−67 to −15)       | −26% (−81 to −13)        | −44% (−96 to −11)     | −35% (−75 to −4)        |

| Leyyo against NestJS, Fastify                      | `tsc` output, 50 routes | `tsc` output, 200 routes | Bundle, 50 routes  | Bundle, 200 routes       |
| -------------------------------------------------- | ----------------------- | ------------------------ | ------------------ | ------------------------ |
| Process start to the first answer                  | +37% (+32 to +46)       | +23% (+19 to +29)        | +29% (+19 to +42)  | equal (+19%, −24 to +32) |
| RSS at the first answer (`ps`)                     | +8% (+3 to +13)         | equal (+3%, −1 to +7)    | +9% (+5 to +14)    | equal (+6%, −1 to +13)   |
| Heap after the start, after `gc()`                 | +26%                    | +13%                     | +26%               | +13%                     |
| Heap after every route answered once, after `gc()` | +24%                    | +8%                      | +23%               | +7%                      |
| First `POST /bikes`                                | +24% (+18 to +43)       | +32% (+20 to +46)        | +32% (+20 to +41)  | equal (+32%, −20 to +54) |
| First `GET` of every list (10 or 40 requests)      | −73% (−94 to −26)       | −66% (−141 to −36)       | −74% (−123 to −34) | −69% (−144 to −14)       |

#### What is deployed

| Side            | Production packages | `node_modules`         | `dist/` (both sizes, with source maps) | Bundle, 50 routes | Bundle, 200 routes |
| --------------- | ------------------- | ---------------------- | -------------------------------------- | ----------------- | ------------------ |
| Leyyo           | 29                  | 8.8 MB (1,067 files)   | 2.0 MB (576 files)                     | 2.17 MB           | 2.99 MB            |
| NestJS, Express | 164                 | 38.2 MB (10,300 files) | 0.5 MB (494 files)                     | 2.82 MB           | 3.03 MB            |
| NestJS, Fastify | 164                 | 38.2 MB (10,300 files) | 0.5 MB (494 files)                     | 5.16 MB           | 5.37 MB            |

Beside its bundles Leyyo deploys the assets of its packages (`leyyo-build assets`): 0.1 MB (73 files). NestJS deploys the packages left out of its bundles, class-validator and class-transformer with theirs (@types/validator@13.15.10, class-transformer@0.5.1, class-validator@0.15.1, libphonenumber-js@1.13.17, validator@13.15.35): 16.4 MB (2,603 files). The NestJS installation is one for both platforms (Express and Fastify are both dependencies of the application).

The files and lines each side writes, which the command prints as its last table, are the table
of "What each side writes" above.

### Again on `@leyyo/server` 2.0.109

The same command later the same day (21:12, load 2.1 to 3.6), `@leyyo/core` 2.0.224 and
`@leyyo/server` 2.0.109 with its per-route start work; every run in
`results/cold-start-2026-12-12-server109.json`. Leyyo per route more, start to the first answer:
383 µs as `tsc` output (397 µs above) and 206 µs bundled (234 µs); 50 routes 148 and 117 ms, 200
routes 206 and 148 ms. NestJS: 215 and 106 µs on Express, 270 and 148 µs on Fastify. The change
is within the ranges of the rows; the per-route cost stays NestJS's lead, and the figures above
stand.

### Again on `@leyyo/core` 2.0.226

2026-12-13 01:55, load 3.3 to 3.6, `@leyyo/core` 2.0.226 and `@leyyo/server` 2.0.109; 2.0.225
reads the default `TZ` without making an `Intl.DateTimeFormat`. Every run in
`results/cold-start-2026-12-12-226.json` (the date of the file is UTC). Start to the first answer,
Leyyo: 143 ms (139–168) for 50 routes and 203 ms (197–212) for 200 as `tsc` output, 112 ms
(110–114) and 143 ms (142–146) bundled, 3 to 6 ms under the run above; NestJS took 211 and 244 ms
on Express, 151 and 167 ms bundled, so Leyyo's lead at 50 and 200 routes grows a little. The cost
per route did not move: 398 µs and 210 µs on Leyyo against 220 µs and 109 µs on Express, 272 µs and
152 µs on Fastify. The RSS at the first answer is 6 to 9 MB lower on Leyyo (105 and 126 MB as
`tsc` output, 99 and 119 MB bundled), per route still about twice Express's (145 against 66 KB).

### Again on `@leyyo/core` 2.0.229

2026-12-13 12:46, load 3.2 to 3.0, `@leyyo/core` 2.0.229 and `@leyyo/server` 2.0.110; 2.0.229 reads
the decorators of a member faster and skips the conflict checks of decorators that are in no
conflict (server-533). Every run in `results/cold-start-2026-12-13.json`. Per route, start to the
first answer: Leyyo 363 µs as `tsc` output and 203 µs bundled (398 and 210 on 2.0.226), against
211 µs and 118 µs on Express (220 and 109) and 243 µs and 154 µs on Fastify (272 and 152). The
`tsc` output gains 20 to 35 µs a route on Leyyo against the run above; the NestJS rows moved too,
so part of it is the machine, and one run of 20 starts a row does not separate it. The cost per
route stays NestJS's lead, about 1.7 times Express's. The whole start: Leyyo 133 ms and 188 ms
for 50 and 200 routes as `tsc` output, 104 ms and 135 ms bundled; NestJS on Express 202 ms and
233 ms, 143 ms and 161 ms bundled.

### Again on `@leyyo/core` 2.0.279

2026-12-24, 11:05 to 11:07, load 4.9 to 4.1, `@leyyo/core` 2.0.279, `@leyyo/server` 2.0.145 and
`@leyyo/server-node` 2.0.41 (server-533). The leyyo-refactor session paused its work during the run.
Every run is in `results/cold-start-2026-12-24.json`.

- **Start to the first answer, per route.** Leyyo: 397 µs as `tsc` output and 212 µs bundled. NestJS
  on Express: 239 µs and 103 µs; on Fastify: 271 µs and 186 µs. The cost per route stays NestJS's
  lead, at 1.7 times Express's built and 2.1 times bundled. Leyyo started at 654 µs and 434 µs a
  route.
- **The whole start.** Leyyo answers first at 200 routes as well. With 50 and 200 routes, Leyyo
  needs 151 ms and 210 ms as `tsc` output and 116 ms and 148 ms bundled. NestJS on Express needs
  220 ms and 256 ms, and 158 ms and 173 ms bundled. Going by the cost per route, Express catches up
  at about 490 routes built and about 430 bundled.
- **Memory per route is still about twice NestJS's.** RSS at the first answer grows 171 KB a route
  built and 152 KB bundled; on Express it grows 69 KB and 82 KB. The heap after the start grows
  48.8 KB a route built and 37.4 KB bundled, against 23.5 KB and 17.9 KB. At 200 routes the RSS is
  131 MB against 124 MB built and 121 MB against 122 MB bundled.
- **The first `GET` of every list is close now.** For forty lists: 18.4 ms built and 18.8 ms bundled,
  against 15.2 ms and 14.6 ms on Express and 11.4 ms on Fastify. It was 27.7 ms and 29.0 ms on
  2026-12-10.
- **A later request does not grow with the routes.** The first `POST /bikes` takes 1.9 ms at 50 and
  at 200 routes, against 3.8 to 4.9 ms on Express and 2.5 to 2.7 ms on Fastify.

### What the numbers say

A range counts every run, so one slow run of twenty is enough to make two rows overlap, and the
table then says "equal". Where a cell is equal through one run the points below say so, with the
run.

- **Process start to the first answer, 50 routes: Leyyo is lower on every row, the ranges apart
  in all four cells.** As `tsc` builds it 146 ms against 198 ms on Express (52 ms, 26%) and 230 ms
  on Fastify (84 ms, 37%); bundled 118 ms against 142 ms (24 ms, 17%) and 166 ms (48 ms, 29%).
  Node.js alone takes 21 ms of each.
- **At 200 routes as built: Leyyo is lower than both, the ranges apart.** 206 ms (202–210) against
  230 ms (224–327) on Express, 24 ms (11%) lower, and against 267 ms (259–286) on Fastify, 61 ms
  (23%) lower.
- **At 200 routes bundled: equal with Express, and equal with Fastify by one run.** 153 ms
  (148–228) against 158 ms (155–170) on Express: Leyyo's median is 5 ms lower (4%), eighteen of
  its runs are at 148 to 155 ms and touch Express's fastest, so equal. Against Fastify's 188 ms
  (184–219) Leyyo's median is 35 ms lower (19%) and 19 of its 20 runs are at most 183 ms, under
  Fastify's fastest 184 ms; one run of 228 ms makes the ranges overlap, so the table says equal.
- **A route costs Leyyo more at the start.** 150 more routes add 60 ms to Leyyo as built and 35 ms
  bundled, 32 ms and 16 ms to NestJS on Express, 36 ms and 23 ms on Fastify: 397 µs and 234 µs a
  route against 212 µs and 108 µs (Express) and 243 µs and 152 µs (Fastify), 1.5 to 2.2 times as
  much. Leyyo's lead at 50 routes is what the framework and its packages cost less (145 package
  files of 8 packages against 1,062 of 85 and 1,331 of 47); between the medians it shrinks against
  Express from 52 ms to 24 ms as built and from 24 ms to 5 ms bundled, against Fastify from 84 ms
  to 61 ms and from 48 ms to 35 ms. Only two sizes were measured, so nothing here says the cost is
  linear in between or beyond.
- **Bundling shortens every start, NestJS's more.** 28 ms and 53 ms on Leyyo (50 and 200 routes),
  56 ms and 72 ms on Express, 64 ms and 79 ms on Fastify: NestJS has more files to stop reading
  (1,125 modules become 356, Leyyo's 211 become one).
- **RSS: within 11 MB of Express, either way.** At 50 routes equal with Express (111 MB and 108 MB
  against 113 MB and 109 MB). Against Fastify at 50 routes Leyyo is lower on both rows, the ranges
  apart: 111 MB against 120 MB as built (9 MB, 8%), 108 MB against 119 MB bundled (11 MB, 9%). At
  200 routes as built NestJS on Express is lower, 123 MB against 134 MB (11 MB, 9%), the ranges
  apart by 2 MB; bundled equal with Express (126 MB against 121 MB, Leyyo's median 5 MB higher,
  the ranges overlapping); equal with Fastify (134 MB against 138 MB, 126 MB against 135 MB). A
  route adds 161 KB and 125 KB of RSS on Leyyo, 70 KB and 81 KB on Express, 120 KB and 109 KB on
  Fastify.
- **Heap after the start: Leyyo is lower in seven of the eight cells; at 200 routes as built
  NestJS on Express is lower.** At 50 routes 19.9 MB against 23.0 MB (Express) and 27.0 MB
  (Fastify) as built, 15.4 MB against 19.5 MB and 20.8 MB bundled: 3.1 to 7.1 MB less (13 to 26%).
  At 200 routes as built 27.1 MB against 26.5 MB on Express, 0.6 MB (3%) more on Leyyo, and 31.1 MB
  on Fastify, 4.0 MB (13%) less; bundled 21.0 MB against 22.1 MB and 24.2 MB, 1.1 MB (5%) and 3.2
  MB (13%) less. A route keeps 49.4 KB and 38.0 KB of heap on Leyyo, 23.5 KB and 17.9 KB on
  Express, 28.0 KB and 23.1 KB on Fastify: 1.6 to 2.1 times as much on Leyyo.
- **Heap after every route answered once.** Leyyo 3.0 to 6.5 MB lower at 50 routes (12 to 24%).
  At 200 routes as built NestJS on Express is 1.5 MB lower (28.0 MB against 29.5 MB, 5%); bundled
  Leyyo is 0.3 MB (1%) lower than Express, and 2.6 MB and 1.9 MB (8%, 7%) lower than Fastify.
  Calling every route once adds 1.3 MB at 50 routes and 2.3 to 2.4 MB at 200 on Leyyo, 1.1 to 1.2
  MB and 1.5 MB on Express, 0.7 to 0.8 MB and 1.0 MB on Fastify.
- **First `POST /bikes`: Leyyo is lower in every cell, apart from Express in all four and from
  Fastify in three.** 1.6 to 1.8 ms on Leyyo, 3.4 to 4.4 ms on Express (1.8 to 2.8 ms more, Leyyo
  53 to 64% lower), 2.3 to 2.4 ms on Fastify (0.5 to 0.8 ms more, 24 to 32%). Against Fastify the
  bundle at 200 routes is equal through one Leyyo run of 2.7 ms (its others at most 2.1 ms,
  Fastify's fastest 2.3 ms). The number of routes does not change it on any row. It is paid once
  per process.
- **First `GET` of every list: NestJS is lower, the ranges apart in all eight cells.** Ten lists
  take 6.5 ms and 6.4 ms on Leyyo, 4.5 ms and 4.4 ms on Express, 3.8 ms and 3.7 ms on Fastify;
  forty lists 19.0 ms and 19.3 ms against 15.0 ms and 14.3 ms and against 11.4 ms on both rows.
  Leyyo takes 1.3 to 1.5 times Express's time and 1.7 times Fastify's: 0.48 to 0.65 ms for the
  first call of a list against 0.36 to 0.45 ms and 0.29 to 0.38 ms, 2.0 to 2.7 ms more over ten
  lists and 4.0 to 7.9 ms more over forty, once per process. The two lists are not the same work
  (Leyyo's reads a `PageQuery` and answers a page, NestJS's returns the array, see "The rows");
  what part of the difference that is was not measured.
- **Start and first calls together.** At 200 routes as built, the start, the first `POST` and the
  forty first lists sum to about 227 ms on Leyyo, 249 ms on Express and 281 ms on Fastify (medians
  added, not a measured row); bundled about 174 ms, 176 ms and 202 ms. Against Express that is 22
  ms less as built and 2 ms less bundled; against Fastify 54 ms and 28 ms less.
- **Modules and output.** A start of the `tsc` output loads 211 and 391 files on Leyyo, 1,125 and
  1,305 on Express, 1,394 and 1,574 on Fastify; a Leyyo bundle is one module, a NestJS bundle 356
  (itself and 355 files of the four packages beside it). Leyyo writes 4 lines (1.0 KB) at both
  sizes, NestJS 75 lines (7.4 KB) and 285 lines (28.2 KB).
- **What is deployed.** Leyyo installs 29 production packages in 8.8 MB, NestJS 164 in 38.2 MB
  (Express and Fastify together). Leyyo's `dist/` is larger, 2.0 MB against 0.5 MB, and its bundle
  grows more with the routes: 2.17 MB to 2.99 MB (about 5.5 KB a route) against 2.82 MB to 3.03 MB
  on Express and 5.16 MB to 5.37 MB on Fastify (about 1.4 KB a route). Beside the bundle Leyyo
  deploys 0.1 MB of assets, NestJS 16.4 MB of class-validator, class-transformer and theirs.
- **Against the run before it** (2026-12-10, `@leyyo/core` 2.0.175 and `@leyyo/server` 2.0.86, the
  same NestJS packages, a busier machine). The starts are faster on every row of both sides, by
  much the same share: Leyyo's medians from 171, 248, 140 and 186 ms to 146, 206, 118 and 153 ms
  (13 to 18% lower), Express's from 237, 272, 165 and 183 ms to 198, 230, 142 and 158 ms (14 to
  16%), Fastify's from 274, 328, 193 and 220 ms to 230, 267, 166 and 188 ms (15 to 19%), and Node.js
  alone from 24 ms to 21 ms; that is the machine, not a release. Leyyo's first lists did move on
  their own: ten lists from 8.4 ms and 8.8 ms to 6.5 ms and 6.4 ms, forty from 26.1 ms and 25.2 ms
  to 19.0 ms and 19.3 ms (23 to 27% lower), while NestJS's stayed within 7% (Express 4.6 to 4.5 and
  4.4 ms, 15.3 to 15.0 ms and 14.4 to 14.3 ms; Fastify 3.6 to 3.8 and 3.7 ms, 10.7 to 11.4 ms). As
  the developer of Leyyo reports, `@leyyo/core` 2.0.212 to 2.0.214 cut the garbage a request
  leaves. Leyyo's first `POST` went from 1.8 to 2.0 ms to 1.6 to 1.8 ms, Express's from 4.1 to 5.4
  ms to 3.4 to 4.4 ms. Leyyo's heap after the start went up by 0.2 to 1.1 MB (18.9 to 19.9 MB, 26.0
  to 27.1 MB, 15.2 to 15.4 MB, 20.5 to 21.0 MB), NestJS's is unchanged; at 200 routes as built
  that turns Leyyo's 0.5 MB less than Express into 0.6 MB more. Ten verdicts of the ranges differ
  from the run before. Apart here, equal there: the start of the `tsc` output at 200 routes against
  both platforms, of the bundle at 50 routes against Express, RSS of the bundle at 50 routes
  against Fastify, the first `POST` against Fastify in three cells, and the ten first lists against
  Express as built and bundled (NestJS lower). Equal here, apart there: the start of the bundle at
  200 routes against Fastify, through Leyyo's one run of 228 ms.
- **Single runs apart from the others.** In the starts: Express as built 233 ms and 262 ms at 50
  routes (the other 18 at most 207 ms) and 287 ms and 327 ms at 200 routes (the others at most
  256 ms), the Leyyo bundle 131 ms at 50 routes (the others at most 119 ms) and 183 ms and 228 ms
  at 200 routes (the others at most 155 ms), Fastify as built 265 ms at 50 routes, the Fastify
  bundle 195 ms and 219 ms. The medians do not move with them; the ranges do. Two "equal" cells
  rest on one run each: the start of the bundle at 200 routes and its first `POST`, both against
  Fastify.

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
  200-route application 3,928 lines against 6,076 (nvl-t853).
- **Equal: the routes.** Every route answers at both sizes, as built and bundled, on both sides
  (nvl-t839 to nvl-t844).
- **Equal: what 150 more routes load.** The files of the 30 more resources and not one package
  file more, on both sides (nvl-t846).
- **Equal: a bundle needs something beside it.** Leyyo's the assets of its packages, NestJS's
  class-validator and class-transformer (nvl-t842, nvl-t843).
- **Equal: the heap is bounded.** At 200 routes under twice the heap at 50, and calling every
  route once adds less than half, on every row (nvl-t848, nvl-t849).
- **Ahead: what a route costs at the start.** 212 µs and 108 µs a route on Express and 243 µs and
  152 µs on Fastify (as built, bundled) against Leyyo's 397 µs and 234 µs; in RSS 70 KB and 81 KB
  (Express) and 120 KB and 109 KB (Fastify) against 161 KB and 125 KB; in heap after the start 23.5
  KB and 17.9 KB (Express) and 28.0 KB and 23.1 KB (Fastify) against 49.4 KB and 38.0 KB.
- **Ahead: RSS at 200 routes as built on Express.** 123 MB (121–131) against 134 MB (133–136): 11
  MB, 9%.
- **Ahead: the heap at 200 routes as built on Express.** After the start 26.5 MB against 27.1 MB
  (0.6 MB, 3%), after every route answered once 28.0 MB against 29.5 MB (1.5 MB, 5%).
- **Ahead: the first `GET` of the lists, in all eight cells.** Forty lists in 15.0 ms and 14.3 ms
  on Express and 11.4 ms on Fastify against Leyyo's 19.0 ms and 19.3 ms; ten lists in 4.5 ms and
  4.4 ms and in 3.8 ms and 3.7 ms against 6.5 ms and 6.4 ms: 1.3 to 1.5 times as long on Leyyo
  against Express, 1.7 times against Fastify. Leyyo's figures are 23 to 27% lower than in the run
  of 2026-12-10 (26.1 ms and 25.2 ms for forty lists), NestJS's about the same.
- **Ahead: what bundling gains, and the size of `dist/`.** Bundling takes 56 to 79 ms off a NestJS
  start and 28 to 53 ms off Leyyo's; `dist/` is 0.5 MB against 2.0 MB, and 150 more routes add
  0.21 MB to a NestJS bundle and 0.82 MB to Leyyo's.
- **Equal: the start of the bundle at 200 routes**, against Express (153 ms against 158 ms,
  Leyyo's median 5 ms lower, the ranges touching) and, by one Leyyo run of 228 ms, against Fastify
  (153 ms against 188 ms). With the first `POST` and the forty first lists added, about 174 ms
  against 176 ms bundled at 200 routes.
- **Equal: RSS** at 50 routes against Express, at 200 routes bundled against Express (126 MB
  against 121 MB, the ranges overlapping) and at 200 routes against Fastify; **the first `POST`**
  of the bundle at 200 routes against Fastify, through one Leyyo run (2.7 ms; Leyyo's median 0.8
  ms lower).
- **Leyyo ahead, for the record:** the start in six of the eight cells (all four at 50 routes, 24
  to 84 ms; the `tsc` output at 200 routes, 24 ms under Express and 61 ms under Fastify), RSS at 50
  routes against Fastify (9 MB and 11 MB), the heap after the start in seven of the eight cells
  (1.1 to 7.1 MB), the first `POST` against Express in all four cells (1.8 to 2.8 ms) and against
  Fastify in three (0.5 to 0.7 ms).

## Measured again alone (2026-12-27)

`node workspaces/cold-start/commands/measure.cjs` from 16:43 at a load average of 1.76 (Node.js
24.22.1, darwin arm64; `@leyyo/core` 2.0.319, `@leyyo/server` 2.0.167, `@nestjs/core` 12.7.6),
20 fresh processes per row; every run in `results/cold-start-2026-12-27.json`. Process start to the
first answer, medians with the lowest and the highest:

| Row             | `tsc`, 50 routes | bundle, 50 routes | `tsc`, 200 routes | bundle, 200 routes |
| --------------- | ---------------- | ----------------- | ----------------- | ------------------ |
| Leyyo           | 138 ms (136–143) | 108 ms (105–110)  | 193 ms (191–201)  | 137 ms (135–139)   |
| NestJS, Express | 196 ms (193–202) | 141 ms (137–143)  | 226 ms (223–231)  | 157 ms (154–159)   |
| NestJS, Fastify | 227 ms (223–231) | 164 ms (161–171)  | 263 ms (260–274)  | 186 ms (183–192)   |

Bundling takes 30 and 56 ms off Leyyo's start, against 55 and 69 ms on Express and 63 and 77 ms
on Fastify. The gain is smaller because there is less to take: bundled, Leyyo still answers first
in every cell, 24% and 13% sooner than Express, 34% and 26% sooner than Fastify. The gain is not a
row of its own; the start of each build is.

## Left as it is, on purpose

- **A resource is 150 lines against 94.** The 56 lines are the contract: four DTOs (the answer,
  the new record, the id in the path, the change) and `@Input`, `@Output` and `@Throws` on each of
  the five routes. They give the answer cast to its DTO, the API document and the typed client
  (`workspaces/output-routes`, `workspaces/api-docs`, `workspaces/sdk`), which NestJS writes in
  other files when it has them. At 200 routes the same holds: 6,076 lines against 3,928.
- **`dist/` is 2.0 MB against 0.5.** Measured 2026-12-27 on the build of this topic: 1.20 MB of
  JavaScript against 0.34 (a controller 6.4 KB against 3.3: the standard decorators that `tsc`
  rewrites for Node.js, and the four DTOs a resource), 0.27 MB of source maps against 0.18, and
  `leyyo.manifest.json`, 0.57 MB, which only the development tools read (the editor, `leyyo
doctor`, `leyyo search`, the lint rules); nothing reads it at runtime. What a deployment carries
  is `dist/` with `node_modules`: 10.8 MB on Leyyo against 38.7 MB on NestJS (see "What is
  deployed"), and the bundles are 2.17 and 2.99 MB against 2.82 and 3.03 MB on Express.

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
