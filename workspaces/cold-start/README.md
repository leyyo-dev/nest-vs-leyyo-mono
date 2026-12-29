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
npm test -w @leyyo/vs-nest-cold-start              # nvl-t839 to nvl-t854, no time measured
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
The measurement of 2026-12-29 ("Results") ran on `@leyyo/core` 2.0.323, `@leyyo/server` 2.0.172,
`@leyyo/server-node` 2.0.49, `@leyyo/common-http` 2.0.103, `@leyyo/security` 2.0.64 and
`@leyyo/build` 2.0.88, NestJS 12.7.6 and Fastify 5.12.10; every other version as above.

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

## Results (2026-12-29)

Measured on 2026-12-29: Node.js 24.22.1, darwin arm64, Apple M3 Max; `@leyyo/core` 2.0.323, `@leyyo/server` 2.0.172, `@leyyo/server-node` 2.0.49, `@leyyo/common-http` 2.0.103, `@leyyo/security` 2.0.64, `@leyyo/build` 2.0.88; `@nestjs/core` 12.7.6 on Express 5.3.0 and on Fastify 5.12.10, class-validator 0.15.1; TypeScript 6.0.3, esbuild 0.28.2; 20 fresh processes per row for the times and the RSS, 10 more for the heap, the modules and the output; median (min–max), a single value when every run gave the same. Every run: `results/cold-start-2026-12-28.json` (the date of the file is UTC). The run took 108 s, from 02:31 local time, with nothing of this repository beside it. The load average was 3.33 at its start (7.83 over the five minutes before) and 3.1 at its end, on 16 cores, so the machine had not settled: the ranges are wider than in the run of 2026-12-27, which started at 1.76. The earlier runs are in "Earlier runs".

#### Process start to the first answer

| Row                             | 50 routes        | 200 routes       | 200 against 50 (medians) | Per route more |
| ------------------------------- | ---------------- | ---------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 164 ms (153–176) | 219 ms (210–248) | +54 ms                   | +362 µs        |
| Leyyo, esbuild bundle           | 128 ms (121–147) | 161 ms (151–194) | +33 ms                   | +220 µs        |
| NestJS, Express, `tsc` output   | 215 ms (202–248) | 248 ms (232–273) | +34 ms                   | +224 µs        |
| NestJS, Express, esbuild bundle | 152 ms (144–168) | 170 ms (162–251) | +18 ms                   | +121 µs        |
| NestJS, Fastify, `tsc` output   | 246 ms (239–262) | 288 ms (271–308) | +42 ms                   | +278 µs        |
| NestJS, Fastify, esbuild bundle | 180 ms (170–197) | 204 ms (191–216) | +23 ms                   | +156 µs        |

Node.js alone (`node -e ""`, the spawn to the exit): 23 ms (20–26).

Both sides are built as ES modules (`"type": "module"`); a resource is 7 files on Leyyo (the
record, the service, the controller and four DTOs) and 6 on NestJS (the module, the service, the
controller and three in `dto` and `entities`). In a profile of `main-50` against `main-200` by
Leyyo's developer (on `@leyyo/core` 2.0.216), about half of Leyyo's cost per route is Node.js
loading and compiling those files, about a third running their decorators and the rest the mount.
So the `tsc` rows measure the application as each side builds it, files included; the bundled rows
take the loading of the files out and are the closer measure of what the framework itself costs per
route (220 against 121 and 156 µs).

#### RSS at the first answer (`ps`)

| Row                             | 50 routes        | 200 routes       | 200 against 50 (medians) | Per route more |
| ------------------------------- | ---------------- | ---------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 115 MB (112–120) | 131 MB (129–139) | +16 MB                   | +112.1 KB      |
| Leyyo, esbuild bundle           | 108 MB (105–113) | 131 MB (128–134) | +22 MB                   | +153.0 KB      |
| NestJS, Express, `tsc` output   | 115 MB (113–121) | 125 MB (123–131) | +11 MB                   | +72.1 KB       |
| NestJS, Express, esbuild bundle | 111 MB (106–116) | 123 MB (121–128) | +13 MB                   | +88.5 KB       |
| NestJS, Fastify, `tsc` output   | 121 MB (119–125) | 138 MB (137–144) | +17 MB                   | +116.5 KB      |
| NestJS, Fastify, esbuild bundle | 123 MB (118–129) | 136 MB (134–144) | +14 MB                   | +92.7 KB       |

#### Heap after the start, after `gc()`

| Row                             | 50 routes           | 200 routes          | 200 against 50 (medians) | Per route more |
| ------------------------------- | ------------------- | ------------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 22.0 MB             | 29.2 MB (29.1–29.2) | +7.2 MB                  | +49.0 KB       |
| Leyyo, esbuild bundle           | 16.6 MB (16.6–16.7) | 22.1 MB             | +5.5 MB                  | +37.5 KB       |
| NestJS, Express, `tsc` output   | 23.2 MB             | 26.6 MB             | +3.5 MB                  | +23.7 KB       |
| NestJS, Express, esbuild bundle | 19.7 MB             | 22.3 MB             | +2.6 MB                  | +18.1 KB       |
| NestJS, Fastify, `tsc` output   | 27.2 MB (27.1–27.2) | 31.3 MB (31.2–31.3) | +4.1 MB                  | +28.0 KB       |
| NestJS, Fastify, esbuild bundle | 20.9 MB             | 24.3 MB             | +3.4 MB                  | +23.1 KB       |

#### Heap after every route answered once, after `gc()`

| Row                             | 50 routes           | 200 routes | 200 against 50 (medians) | Per route more |
| ------------------------------- | ------------------- | ---------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 23.3 MB             | 31.6 MB    | +8.2 MB                  | +56.2 KB       |
| Leyyo, esbuild bundle           | 17.9 MB (17.9–18.0) | 24.5 MB    | +6.5 MB                  | +44.5 KB       |
| NestJS, Express, `tsc` output   | 24.4 MB             | 28.2 MB    | +3.9 MB                  | +26.4 KB       |
| NestJS, Express, esbuild bundle | 20.7 MB             | 23.8 MB    | +3.0 MB                  | +20.8 KB       |
| NestJS, Fastify, `tsc` output   | 27.9 MB             | 32.3 MB    | +4.4 MB                  | +30.1 KB       |
| NestJS, Fastify, esbuild bundle | 21.7 MB             | 25.3 MB    | +3.6 MB                  | +24.7 KB       |

#### First `POST /bikes`

| Row                             | 50 routes        | 200 routes       | 200 against 50 (medians) | Per route more |
| ------------------------------- | ---------------- | ---------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 2.2 ms (2.0–2.7) | 2.2 ms (2.0–2.7) | −0.0 ms                  | −0 µs          |
| Leyyo, esbuild bundle           | 2.1 ms (1.9–2.7) | 2.1 ms (2.0–2.8) | +0.1 ms                  | +0 µs          |
| NestJS, Express, `tsc` output   | 4.6 ms (4.3–5.1) | 4.6 ms (4.3–6.5) | −0.0 ms                  | −0 µs          |
| NestJS, Express, esbuild bundle | 3.5 ms (3.3–4.6) | 3.7 ms (3.4–4.7) | +0.2 ms                  | +1 µs          |
| NestJS, Fastify, `tsc` output   | 2.5 ms (2.3–3.2) | 2.5 ms (2.4–3.1) | −0.0 ms                  | −0 µs          |
| NestJS, Fastify, esbuild bundle | 2.5 ms (2.3–3.4) | 2.6 ms (2.4–3.1) | +0.1 ms                  | +0 µs          |

#### First `GET` of every list (10 or 40 requests)

| Row                             | 50 routes        | 200 routes          | 200 against 50 (medians) | Per route more |
| ------------------------------- | ---------------- | ------------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 6.2 ms (5.5–7.1) | 18.0 ms (16.0–28.5) | +11.9 ms                 | +79 µs         |
| Leyyo, esbuild bundle           | 6.4 ms (5.8–8.1) | 18.2 ms (16.1–20.5) | +11.9 ms                 | +79 µs         |
| NestJS, Express, `tsc` output   | 4.7 ms (3.9–5.1) | 15.3 ms (12.4–18.0) | +10.6 ms                 | +71 µs         |
| NestJS, Express, esbuild bundle | 4.5 ms (3.6–6.0) | 14.5 ms (12.6–16.0) | +10.0 ms                 | +67 µs         |
| NestJS, Fastify, `tsc` output   | 3.9 ms (3.2–4.6) | 11.1 ms (9.3–12.7)  | +7.2 ms                  | +48 µs         |
| NestJS, Fastify, esbuild bundle | 3.7 ms (3.1–4.5) | 11.5 ms (9.1–13.6)  | +7.8 ms                  | +52 µs         |

#### Modules loaded at the start, and what the process wrote by its first answer

| Row                             | Modules, 50 routes (own + packages) | Modules, 200 routes (own + packages) | Packages loaded | Output, 50 routes | Output, 200 routes |
| ------------------------------- | ----------------------------------- | ------------------------------------ | --------------- | ----------------- | ------------------ |
| Leyyo, `tsc` output             | 239 (65 + 174)                      | 419 (245 + 174)                      | 9               | 4 lines, 1.0 KB   | 4 lines, 1.0 KB    |
| Leyyo, esbuild bundle           | 1 (1 + 0)                           | 1 (1 + 0)                            | 0               | 4 lines, 1.0 KB   | 4 lines, 1.0 KB    |
| NestJS, Express, `tsc` output   | 1,127 (63 + 1,064)                  | 1,307 (243 + 1,064)                  | 85              | 75 lines, 7.4 KB  | 285 lines, 28.2 KB |
| NestJS, Express, esbuild bundle | 356 (1 + 355)                       | 356 (1 + 355)                        | 4               | 75 lines, 7.4 KB  | 285 lines, 28.2 KB |
| NestJS, Fastify, `tsc` output   | 1,396 (63 + 1,333)                  | 1,576 (243 + 1,333)                  | 47              | 75 lines, 7.4 KB  | 285 lines, 28.2 KB |
| NestJS, Fastify, esbuild bundle | 356 (1 + 355)                       | 356 (1 + 355)                        | 4               | 75 lines, 7.4 KB  | 285 lines, 28.2 KB |

#### Like with like

(Nest − Leyyo) / Nest of the medians: positive when Leyyo is lower, negative when NestJS is; "equal" where the min–max ranges of the two rows overlap (`workspaces/lazy/commands/stats.cjs`).

| Leyyo against NestJS, Express                      | `tsc` output, 50 routes | `tsc` output, 200 routes  | Bundle, 50 routes        | Bundle, 200 routes      |
| -------------------------------------------------- | ----------------------- | ------------------------- | ------------------------ | ----------------------- |
| Process start to the first answer                  | +24% (+13 to +38)       | equal (+12%, −7 to +23)   | equal (+16%, −2 to +28)  | equal (+5%, −20 to +40) |
| RSS at the first answer (`ps`)                     | equal (+0%, −6 to +8)   | equal (−4%, −13 to +2)    | equal (+2%, −6 to +10)   | equal (−6%, −11 to +0)  |
| Heap after the start, after `gc()`                 | +5%                     | −9% (−10 to −9)           | +16% (+15 to +16)        | +1%                     |
| Heap after every route answered once, after `gc()` | +4%                     | −12%                      | +13%                     | −3%                     |
| First `POST /bikes`                                | +52% (+37 to +61)       | +52% (+37 to +69)         | +42% (+18 to +58)        | +43% (+17 to +58)       |
| First `GET` of every list (10 or 40 requests)      | −31% (−81 to −8)        | equal (−18%, −130 to +11) | equal (−41%, −127 to +3) | −25% (−63 to −0)        |

| Leyyo against NestJS, Fastify                      | `tsc` output, 50 routes  | `tsc` output, 200 routes | Bundle, 50 routes        | Bundle, 200 routes       |
| -------------------------------------------------- | ------------------------ | ------------------------ | ------------------------ | ------------------------ |
| Process start to the first answer                  | +33% (+26 to +42)        | +24% (+8 to +32)         | +29% (+14 to +39)        | equal (+21%, −2 to +30)  |
| RSS at the first answer (`ps`)                     | equal (+6%, −1 to +10)   | equal (+5%, −1 to +11)   | +12% (+5 to +19)         | equal (+4%, −0 to +11)   |
| Heap after the start, after `gc()`                 | +19%                     | +7%                      | +21% (+20 to +21)        | +9%                      |
| Heap after every route answered once, after `gc()` | +16%                     | +2%                      | +17%                     | +3%                      |
| First `POST /bikes`                                | equal (+12%, −17 to +39) | equal (+12%, −15 to +36) | equal (+19%, −18 to +43) | equal (+18%, −17 to +37) |
| First `GET` of every list (10 or 40 requests)      | −58% (−121 to −19)       | −62% (−207 to −27)       | −71% (−166 to −30)       | −58% (−125 to −18)       |

#### What is deployed

| Side            | Production packages | `node_modules`         | `dist/` (both sizes, with source maps) | Bundle, 50 routes | Bundle, 200 routes |
| --------------- | ------------------- | ---------------------- | -------------------------------------- | ----------------- | ------------------ |
| Leyyo           | 30                  | 8.7 MB (1,219 files)   | 2.0 MB (576 files)                     | 2.59 MB           | 3.41 MB            |
| NestJS, Express | 164                 | 38.5 MB (10,313 files) | 0.5 MB (494 files)                     | 2.87 MB           | 3.07 MB            |
| NestJS, Fastify | 164                 | 38.5 MB (10,313 files) | 0.5 MB (494 files)                     | 5.24 MB           | 5.45 MB            |

Beside its bundles Leyyo deploys the assets of its packages (`leyyo-build assets`): 0.1 MB (114 files). NestJS deploys the packages left out of its bundles, class-validator and class-transformer with theirs (@types/validator@13.15.10, class-transformer@0.5.1, class-validator@0.15.1, libphonenumber-js@1.13.17, validator@13.15.35): 16.4 MB (2,603 files). The NestJS installation is one for both platforms (Express and Fastify are both dependencies of the application).

The files and lines each side writes, which the command prints as its last table, are the table
of "What each side writes" above.

### What the numbers say

A range counts every run, so one slow run of twenty is enough to make two rows overlap, and the
table then says "equal".

- **Process start to the first answer, 50 routes: Leyyo is lower, apart in three of four cells.** As
  `tsc` builds it 164 ms against 215 ms on Express (51 ms, 24%) and 246 ms on Fastify (82 ms, 33%);
  bundled 128 ms against 180 ms on Fastify (53 ms, 29%). Bundled against Express's 152 ms the median
  is 24 ms (16%) lower and the ranges overlap by 3 ms (121–147 against 144–168), through Leyyo's
  slowest run (the others at most 137 ms): equal. Node.js alone takes 23 ms of each.
- **At 200 routes: equal with Express, as built and bundled.** 219 ms (210–248) against 248 ms
  (232–273) as built and 161 ms (151–194) against 170 ms (162–251) bundled: Leyyo's medians are 12%
  and 5% lower, the ranges overlap. In the run of 2026-12-27 both were apart, with Leyyo lower. Against
  Fastify Leyyo is lower as built, 219 against 288 ms (24%), and equal bundled, 161 against 204 ms,
  through one Leyyo run of 194 ms (the others at most 170 ms).
- **A route costs Leyyo more at the start.** 150 more routes add 54 ms to Leyyo as built and 33 ms
  bundled, 34 and 18 ms to NestJS on Express, 42 and 23 ms on Fastify: 362 and 220 µs a route against
  224 and 121 µs (Express) and 278 and 156 µs (Fastify), 1.3 to 1.8 times as much. If the cost per
  route stayed the same beyond the two measured sizes, which nothing here shows, Express would catch
  up at about 420 routes as built and 290 bundled.
- **Leyyo slowed down more than NestJS since 2026-12-27.** Its four medians are 13 to 19% higher than in
  that run, Express's and Fastify's 8 to 10%, on a busier machine. The modules loaded and the heap are
  those of 2026-12-27 on both sides. Whether the rest is the machine or `@leyyo/core` 2.0.319 to
  2.0.323 (`@leyyo/server` 2.0.167 to 2.0.172) was not measured.
- **Bundling shortens every start, NestJS's more.** 36 and 58 ms on Leyyo (50 and 200 routes), 63 and
  78 ms on Express, 66 and 84 ms on Fastify. The gain is not a row of its own; the start of each build
  is.
- **RSS: equal in seven of eight cells.** Against Express 115 and 131 MB on Leyyo against 115 and 125 MB
  as built, 108 and 131 MB against 111 and 123 MB bundled: at 200 routes Express's medians are 5 and
  7 MB lower, inside the ranges. Against Fastify Leyyo is lower beyond the ranges on the bundle at 50
  routes (108 against 123 MB, 12%). A route adds 112 and 153 KB of RSS on Leyyo, 72 and 88 KB on
  Express, 117 and 93 KB on Fastify.
- **Heap after the start: Leyyo is lower in seven of the eight cells, NestJS on Express at 200 routes as
  built.** There it is 26.6 against 29.2 MB, 2.6 MB (9%) less on Express. Elsewhere Leyyo holds 0.2 to
  5.2 MB less (1 to 21%); against the Express bundle at 200 routes it is 22.1 against 22.3 MB. A route
  keeps 49.0 and 37.5 KB of heap on Leyyo, 23.7 and 18.1 KB on Express, 28.0 and 23.1 KB on Fastify.
- **Heap after every route answered once: NestJS on Express is lower at 200 routes, as built and
  bundled.** 28.2 against 31.6 MB (12%) and 23.8 against 24.5 MB (3%). At 50 routes Leyyo is lower than
  Express by 1.1 and 2.8 MB, and lower than Fastify in all four cells (0.7 to 4.6 MB).
- **First `POST /bikes`: Leyyo is lower than Express in all four cells, equal with Fastify in all
  four.** 2.1 to 2.2 ms on Leyyo against 3.5 to 4.6 ms on Express (42 to 52% lower). On Fastify it is
  2.5 to 2.6 ms: Leyyo's medians are 0.3 to 0.5 ms lower and the ranges overlap; on 2026-12-12 three of
  the four were apart. The number of routes does not change it on any row. It is paid once per process.
- **First `GET` of every list: NestJS is lower, apart in six of the eight cells.** Ten lists take 6.2
  and 6.4 ms on Leyyo (as built, bundled), 4.7 and 4.5 ms on Express, 3.9 and 3.7 ms on Fastify; forty
  lists 18.0 and 18.2 ms against 15.3 and 14.5 ms and against 11.1 and 11.5 ms. The two equal cells are
  against Express, ten lists bundled and forty as built, with Leyyo's medians 41% and 18% higher. The two lists are not the same work (Leyyo's reads a `PageQuery` and
  answers a page, NestJS's returns the array, see "The rows"); what part of the difference that is was
  not measured.
- **Start and first calls together.** At 200 routes as built, the start, the first `POST` and the forty
  first lists sum to about 239 ms on Leyyo, 268 ms on Express and 302 ms on Fastify (medians added, not
  a measured row); bundled about 181, 188 and 218 ms.
- **Modules and output.** A start of the `tsc` output loads 239 and 419 files on Leyyo, 1,127 and 1,307
  on Express, 1,396 and 1,576 on Fastify; a Leyyo bundle is one module, a NestJS bundle 356 (itself and
  355 files of the four packages beside it). Leyyo writes 4 lines (1.0 KB) at both sizes, NestJS 75
  lines (7.4 KB) and 285 lines (28.2 KB).
- **What is deployed.** Leyyo installs 30 production packages in 8.7 MB, NestJS 164 in 38.5 MB (Express
  and Fastify together). Leyyo's `dist/` is larger, 2.0 against 0.5 MB. Its bundle grows more with the
  routes, 2.59 to 3.41 MB (about 5.5 KB a route) against 2.87 to 3.07 MB on Express and 5.24 to 5.45 MB
  on Fastify (about 1.4 KB a route), so at 200 routes Express's bundle is now the smaller one. Beside
  the bundle Leyyo deploys 0.1 MB of assets, NestJS 16.4 MB of class-validator, class-transformer and
  theirs.

### Earlier runs

Superseded by the run above; every run of each is in its file under `results/`. Process start to the
first answer, medians:

| Run               | `@leyyo/core` | Leyyo, `tsc`, 50 / 200 | Leyyo, bundle, 50 / 200 | Express, `tsc`, 50 / 200 | Express, bundle, 50 / 200 | Fastify, `tsc`, 50 / 200 | Fastify, bundle, 50 / 200 | Node.js alone |
| ----------------- | ------------- | ---------------------- | ----------------------- | ------------------------ | ------------------------- | ------------------------ | ------------------------- | ------------- |
| 2026-12-10        | 2.0.175       | 171 / 248 ms           | 140 / 186 ms            | 237 / 272 ms             | 165 / 183 ms              | 274 / 328 ms             | 193 / 220 ms              | 24 ms         |
| 2026-12-12, 13:55 | 2.0.216       | 146 / 206 ms           | 118 / 153 ms            | 198 / 230 ms             | 142 / 158 ms              | 230 / 267 ms             | 166 / 188 ms              | 21 ms         |
| 2026-12-12, 21:12 | 2.0.224       | 148 / 206 ms           | 117 / 148 ms            | 206 / 238 ms             | 147 / 163 ms              | 238 / 279 ms             | 172 / 194 ms              | 21 ms         |
| 2026-12-13, 01:55 | 2.0.226       | 143 / 203 ms           | 112 / 143 ms            | 211 / 244 ms             | 151 / 167 ms              | 244 / 285 ms             | 178 / 200 ms              | 22 ms         |
| 2026-12-13, 12:46 | 2.0.229       | 133 / 188 ms           | 104 / 135 ms            | 202 / 233 ms             | 143 / 161 ms              | 235 / 272 ms             | 166 / 189 ms              | 21 ms         |
| 2026-12-24        | 2.0.279       | 151 / 210 ms           | 116 / 148 ms            | 220 / 256 ms             | 158 / 173 ms              | 256 / 296 ms             | 181 / 209 ms              | 23 ms         |
| 2026-12-27        | 2.0.319       | 138 / 193 ms           | 108 / 137 ms            | 196 / 226 ms             | 141 / 157 ms              | 227 / 263 ms             | 164 / 186 ms              | 20 ms         |
| 2026-12-29        | 2.0.323       | 164 / 219 ms           | 128 / 161 ms            | 215 / 248 ms             | 152 / 170 ms              | 246 / 288 ms             | 180 / 204 ms              | 23 ms         |

The NestJS packages are 12.6.3 up to 2026-12-24 and 12.7.6 after it. The machine was not in the same
state on these days: Node.js alone and the NestJS rows, whose packages did not change, move by up to about a quarter. Compare the rows of one run, not one row across runs.

#### Again on `@leyyo/server` 2.0.109

The same command later the same day (21:12, load 2.1 to 3.6), `@leyyo/core` 2.0.224 and
`@leyyo/server` 2.0.109 with its per-route start work; every run in
`results/cold-start-2026-12-12-server109.json`. Leyyo per route more, start to the first answer:
383 µs as `tsc` output (397 µs in the run of 13:55) and 206 µs bundled (234 µs); 50 routes 148 and 117 ms, 200
routes 206 and 148 ms. NestJS: 215 and 106 µs on Express, 270 and 148 µs on Fastify. The change
is within the ranges of the rows; the per-route cost stays NestJS's lead.

#### Again on `@leyyo/core` 2.0.226

2026-12-13 01:55, load 3.3 to 3.6, `@leyyo/core` 2.0.226 and `@leyyo/server` 2.0.109; 2.0.225
reads the default `TZ` without making an `Intl.DateTimeFormat`. Every run in
`results/cold-start-2026-12-12-226.json` (the date of the file is UTC). Start to the first answer,
Leyyo: 143 ms (139–168) for 50 routes and 203 ms (197–212) for 200 as `tsc` output, 112 ms
(110–114) and 143 ms (142–146) bundled, 3 to 6 ms under the run above; NestJS took 211 and 244 ms
on Express, 151 and 167 ms bundled, so Leyyo's lead at 50 and 200 routes grows a little. The cost
per route did not move: 398 µs and 210 µs on Leyyo against 220 µs and 109 µs on Express, 272 µs and
152 µs on Fastify. The RSS at the first answer is 6 to 9 MB lower on Leyyo (105 and 126 MB as
`tsc` output, 99 and 119 MB bundled), per route still about twice Express's (145 against 66 KB).

#### Again on `@leyyo/core` 2.0.229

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

#### Again on `@leyyo/core` 2.0.279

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

#### Measured again alone (2026-12-27)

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
on Fastify. The gain is smaller because there is less to take: bundled, Leyyo answered first
in every cell, 24% and 13% sooner than Express, 34% and 26% sooner than Fastify, the ranges apart.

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
- **Ahead: what a route costs at the start.** 224 and 121 µs a route on Express and 278 and 156 µs on
  Fastify (as built, bundled) against Leyyo's 362 and 220 µs; in heap after the start 23.7 and 18.1 KB
  (Express) and 28.0 and 23.1 KB (Fastify) against 49.0 and 37.5 KB.
- **Ahead: the heap at 200 routes on Express.** As built 26.6 against 29.2 MB after the start (9%) and
  28.2 against 31.6 MB after every route answered once (12%); bundled 23.8 against 24.5 MB after every
  route (3%).
- **Ahead: the first `GET` of the lists, in six of the eight cells.** Forty lists in 14.5 ms on Express
  bundled and 11.1 and 11.5 ms on Fastify against Leyyo's 18.0 and 18.2 ms; ten lists in 4.7 ms on
  Express as built and 3.9 and 3.7 ms on Fastify against 6.2 and 6.4 ms. The other two, against Express,
  are equal by the ranges with Express's median lower.
- **Ahead: what bundling gains, the size of `dist/` and of a large bundle.** Bundling takes 63 to 84 ms
  off a NestJS start and 36 to 58 ms off Leyyo's; `dist/` is 0.5 against 2.0 MB; the bundle of 200
  routes is 3.07 MB on Express against 3.41 MB.
- **Equal: the start at 200 routes against Express**, as built (219 against 248 ms) and bundled (161
  against 170 ms), **the bundled start at 50 routes against Express** (128 against 152 ms) and **the
  bundled start at 200 routes against Fastify** (161 against 204 ms): Leyyo's median is lower in each,
  the ranges overlap. All four were apart in the run of 2026-12-27, with Leyyo lower.
- **Equal: RSS** in seven of the eight cells, and **the first `POST` against Fastify** in all four.
- **Leyyo ahead, for the record:** the start in four of the eight cells (at 50 routes as built against
  both, 51 and 82 ms, and bundled against Fastify, 53 ms; at 200 routes as built against Fastify, 69
  ms), RSS of the bundle at 50 routes against Fastify (15 MB), the heap after the start in seven of the
  eight cells (0.2 to 5.2 MB) and the first `POST` against Express in all four (1.5 to 2.4 ms).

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
  is `dist/` with `node_modules`: 10.7 MB on Leyyo against 39.0 MB on NestJS (see "What is
  deployed"; NestJS's holds both platforms), and the bundles are 2.59 and 3.41 MB against 2.87 and
  3.07 MB on Express.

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
