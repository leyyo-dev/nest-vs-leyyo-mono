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
The measurement of 2026-12-10 ("Results") ran on `@leyyo/core` 2.0.175, `@leyyo/server` 2.0.86,
`@leyyo/server-node` 2.0.25, `@leyyo/common-http` 2.0.67, `@leyyo/security` 2.0.34 and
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

Measured on 2026-12-10: Node.js 24.22.1, darwin arm64, Apple M3 Max; `@leyyo/core` 2.0.175, `@leyyo/server` 2.0.86, `@leyyo/server-node` 2.0.25; `@nestjs/core` 12.6.3 on Express 5.3.0 and on Fastify 5.12.8, class-validator 0.15.1; TypeScript 6.0.3, esbuild 0.28.2; 20 fresh processes per row for the times and the RSS, 10 more for the heap, the modules and the output; median (min–max), a single value when every run gave the same. Every run: `results/cold-start-2026-12-10.json`. The run took 123 s. The machine was not idle: its load average was about 4 at the start, and about 10 right after the end, which counts the run itself and a build that started after it, on 16 cores. A run an hour earlier on the same versions, at a load average of about 5 to 10, had wider ranges from single slow runs; the last but one point of "What the numbers say" names the cells whose verdict differs between the two, and the run before those, on `@leyyo/server` 2.0.82.

#### Process start to the first answer

| Row                             | 50 routes        | 200 routes       | 200 against 50 (medians) | Per route more |
| ------------------------------- | ---------------- | ---------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 171 ms (165–192) | 248 ms (239–341) | +77 ms                   | +512 µs        |
| Leyyo, esbuild bundle           | 140 ms (133–167) | 186 ms (177–194) | +47 ms                   | +312 µs        |
| NestJS, Express, `tsc` output   | 237 ms (224–284) | 272 ms (261–319) | +35 ms                   | +232 µs        |
| NestJS, Express, esbuild bundle | 165 ms (157–181) | 183 ms (176–210) | +18 ms                   | +119 µs        |
| NestJS, Fastify, `tsc` output   | 274 ms (259–333) | 328 ms (305–379) | +54 ms                   | +359 µs        |
| NestJS, Fastify, esbuild bundle | 193 ms (186–274) | 220 ms (213–310) | +26 ms                   | +176 µs        |

Node.js alone (`node -e ""`, the spawn to the exit): 24 ms (23–27).

#### RSS at the first answer (`ps`)

| Row                             | 50 routes        | 200 routes       | 200 against 50 (medians) | Per route more |
| ------------------------------- | ---------------- | ---------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 110 MB (108–117) | 135 MB (132–141) | +24 MB                   | +165.7 KB      |
| Leyyo, esbuild bundle           | 110 MB (108–117) | 129 MB (126–134) | +19 MB                   | +131.6 KB      |
| NestJS, Express, `tsc` output   | 115 MB (111–119) | 124 MB (122–129) | +9 MB                    | +64.8 KB       |
| NestJS, Express, esbuild bundle | 110 MB (107–115) | 122 MB (118–129) | +13 MB                   | +86.9 KB       |
| NestJS, Fastify, `tsc` output   | 122 MB (120–125) | 142 MB (138–145) | +20 MB                   | +133.9 KB      |
| NestJS, Fastify, esbuild bundle | 121 MB (117–126) | 138 MB (132–145) | +17 MB                   | +116.7 KB      |

#### Heap after the start, after `gc()`

| Row                             | 50 routes | 200 routes          | 200 against 50 (medians) | Per route more |
| ------------------------------- | --------- | ------------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 18.9 MB   | 26.0 MB             | +7.1 MB                  | +48.7 KB       |
| Leyyo, esbuild bundle           | 15.2 MB   | 20.5 MB (20.5–20.6) | +5.4 MB                  | +36.7 KB       |
| NestJS, Express, `tsc` output   | 23.0 MB   | 26.5 MB             | +3.4 MB                  | +23.5 KB       |
| NestJS, Express, esbuild bundle | 19.5 MB   | 22.1 MB (22.1–22.2) | +2.6 MB                  | +17.9 KB       |
| NestJS, Fastify, `tsc` output   | 27.0 MB   | 31.1 MB (31.0–31.2) | +4.1 MB                  | +28.3 KB       |
| NestJS, Fastify, esbuild bundle | 20.8 MB   | 24.2 MB             | +3.4 MB                  | +23.1 KB       |

#### Heap after every route answered once, after `gc()`

| Row                             | 50 routes | 200 routes          | 200 against 50 (medians) | Per route more |
| ------------------------------- | --------- | ------------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 20.1 MB   | 28.3 MB             | +8.2 MB                  | +56.0 KB       |
| Leyyo, esbuild bundle           | 16.4 MB   | 22.8 MB (22.8–22.9) | +6.4 MB                  | +44.0 KB       |
| NestJS, Express, `tsc` output   | 24.2 MB   | 28.0 MB             | +3.8 MB                  | +26.2 KB       |
| NestJS, Express, esbuild bundle | 20.6 MB   | 23.6 MB             | +3.0 MB                  | +20.6 KB       |
| NestJS, Fastify, `tsc` output   | 27.7 MB   | 32.1 MB             | +4.4 MB                  | +30.1 KB       |
| NestJS, Fastify, esbuild bundle | 21.6 MB   | 25.2 MB             | +3.6 MB                  | +24.7 KB       |

#### First `POST /bikes`

| Row                             | 50 routes        | 200 routes       | 200 against 50 (medians) | Per route more |
| ------------------------------- | ---------------- | ---------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 2.0 ms (1.5–2.6) | 1.8 ms (1.6–2.8) | −0.2 ms                  | −1 µs          |
| Leyyo, esbuild bundle           | 1.8 ms (1.6–2.8) | 1.8 ms (1.5–2.7) | −0.0 ms                  | −0 µs          |
| NestJS, Express, `tsc` output   | 5.4 ms (5.0–8.5) | 5.3 ms (4.9–5.9) | −0.1 ms                  | −1 µs          |
| NestJS, Express, esbuild bundle | 4.1 ms (3.8–5.2) | 4.2 ms (3.9–6.3) | +0.0 ms                  | +0 µs          |
| NestJS, Fastify, `tsc` output   | 2.8 ms (2.5–3.5) | 3.0 ms (2.6–3.6) | +0.1 ms                  | +1 µs          |
| NestJS, Fastify, esbuild bundle | 2.8 ms (2.6–3.8) | 3.0 ms (2.7–3.8) | +0.1 ms                  | +1 µs          |

#### First `GET` of every list (10 or 40 requests)

| Row                             | 50 routes         | 200 routes          | 200 against 50 (medians) | Per route more |
| ------------------------------- | ----------------- | ------------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 8.4 ms (7.2–11.2) | 26.1 ms (22.9–34.2) | +17.7 ms                 | +118 µs        |
| Leyyo, esbuild bundle           | 8.8 ms (7.4–11.6) | 25.2 ms (22.7–32.6) | +16.4 ms                 | +109 µs        |
| NestJS, Express, `tsc` output   | 4.6 ms (4.1–8.7)  | 15.3 ms (13.0–16.6) | +10.7 ms                 | +71 µs         |
| NestJS, Express, esbuild bundle | 4.6 ms (3.7–8.0)  | 14.4 ms (13.4–17.8) | +9.8 ms                  | +65 µs         |
| NestJS, Fastify, `tsc` output   | 3.6 ms (2.9–5.3)  | 10.7 ms (9.4–15.8)  | +7.2 ms                  | +48 µs         |
| NestJS, Fastify, esbuild bundle | 3.6 ms (3.1–4.8)  | 10.6 ms (9.7–15.5)  | +7.0 ms                  | +46 µs         |

#### Modules loaded at the start, and what the process wrote by its first answer

| Row                             | Modules, 50 routes (own + packages) | Modules, 200 routes (own + packages) | Packages loaded | Output, 50 routes | Output, 200 routes |
| ------------------------------- | ----------------------------------- | ------------------------------------ | --------------- | ----------------- | ------------------ |
| Leyyo, `tsc` output             | 209 (66 + 143)                      | 389 (246 + 143)                      | 8               | 4 lines, 1.0 KB   | 4 lines, 1.0 KB    |
| Leyyo, esbuild bundle           | 1 (1 + 0)                           | 1 (1 + 0)                            | 0               | 4 lines, 1.0 KB   | 4 lines, 1.0 KB    |
| NestJS, Express, `tsc` output   | 1,125 (63 + 1,062)                  | 1,305 (243 + 1,062)                  | 85              | 75 lines, 7.4 KB  | 285 lines, 28.2 KB |
| NestJS, Express, esbuild bundle | 356 (1 + 355)                       | 356 (1 + 355)                        | 4               | 75 lines, 7.4 KB  | 285 lines, 28.2 KB |
| NestJS, Fastify, `tsc` output   | 1,394 (63 + 1,331)                  | 1,574 (243 + 1,331)                  | 47              | 75 lines, 7.4 KB  | 285 lines, 28.2 KB |
| NestJS, Fastify, esbuild bundle | 356 (1 + 355)                       | 356 (1 + 355)                        | 4               | 75 lines, 7.4 KB  | 285 lines, 28.2 KB |

#### Like with like

(Nest − Leyyo) / Nest of the medians: positive when Leyyo is lower, negative when NestJS is; "equal" where the min–max ranges of the two rows overlap (`workspaces/lazy/commands/stats.cjs`).

| Leyyo against NestJS, Express                      | `tsc` output, 50 routes   | `tsc` output, 200 routes | Bundle, 50 routes        | Bundle, 200 routes      |
| -------------------------------------------------- | ------------------------- | ------------------------ | ------------------------ | ----------------------- |
| Process start to the first answer                  | +28% (+14 to +42)         | equal (+9%, −31 to +25)  | equal (+15%, −6 to +27)  | equal (−2%, −10 to +16) |
| RSS at the first answer (`ps`)                     | equal (+4%, −5 to +10)    | −8% (−15 to −2)          | equal (−0%, −9 to +6)    | equal (−5%, −14 to +2)  |
| Heap after the start, after `gc()`                 | +18%                      | +2%                      | +22%                     | +7%                     |
| Heap after every route answered once, after `gc()` | +17%                      | −1%                      | +20%                     | +3%                     |
| First `POST /bikes`                                | +63% (+48 to +82)         | +66% (+42 to +72)        | +56% (+27 to +68)        | +57% (+29 to +76)       |
| First `GET` of every list (10 or 40 requests)      | equal (−81%, −173 to +17) | −70% (−163 to −38)       | equal (−91%, −216 to +7) | −75% (−144 to −27)      |

| Leyyo against NestJS, Fastify                      | `tsc` output, 50 routes | `tsc` output, 200 routes | Bundle, 50 routes       | Bundle, 200 routes      |
| -------------------------------------------------- | ----------------------- | ------------------------ | ----------------------- | ----------------------- |
| Process start to the first answer                  | +38% (+26 to +50)       | equal (+24%, −12 to +37) | +28% (+10 to +52)       | +15% (+9 to +43)        |
| RSS at the first answer (`ps`)                     | +10% (+2 to +14)        | equal (+5%, −2 to +9)    | equal (+9%, +0 to +15)  | equal (+7%, −2 to +13)  |
| Heap after the start, after `gc()`                 | +30%                    | +16% (+16 to +17)        | +27%                    | +15%                    |
| Heap after every route answered once, after `gc()` | +27% (+27 to +28)       | +12%                     | +24%                    | +9%                     |
| First `POST /bikes`                                | equal (+29%, −3 to +56) | equal (+40%, −10 to +55) | equal (+35%, −6 to +56) | equal (+39%, −3 to +60) |
| First `GET` of every list (10 or 40 requests)      | −135% (−279 to −37)     | −143% (−264 to −45)      | −145% (−270 to −54)     | −139% (−238 to −47)     |

#### What is deployed

| Side            | Production packages | `node_modules`         | `dist/` (both sizes, with source maps) | Bundle, 50 routes | Bundle, 200 routes |
| --------------- | ------------------- | ---------------------- | -------------------------------------- | ----------------- | ------------------ |
| Leyyo           | 29                  | 8.3 MB (1,050 files)   | 1.9 MB (576 files)                     | 2.05 MB           | 2.86 MB            |
| NestJS, Express | 164                 | 38.2 MB (10,300 files) | 0.5 MB (494 files)                     | 2.82 MB           | 3.03 MB            |
| NestJS, Fastify | 164                 | 38.2 MB (10,300 files) | 0.5 MB (494 files)                     | 5.16 MB           | 5.37 MB            |

Beside its bundles Leyyo deploys the assets of its packages (`leyyo-build assets`): 0.1 MB (72 files). NestJS deploys the packages left out of its bundles, class-validator and class-transformer with theirs (@types/validator@13.15.10, class-transformer@0.5.1, class-validator@0.15.1, libphonenumber-js@1.13.17, validator@13.15.35): 16.4 MB (2,603 files). The NestJS installation is one for both platforms (Express and Fastify are both dependencies of the application).

The files and lines each side writes, which the command prints as its last table, are the table
of "What each side writes" above.

### What the numbers say

A range counts every run, so one slow run of twenty is enough to make two rows overlap, and the
table then says "equal". Where a cell is equal through one run the points below say so, with the
run.

- **Process start to the first answer, 50 routes: Leyyo's median is lower on every row; by the
  ranges three of the four cells are apart.** As `tsc` builds it 171 ms against 237 ms on Express
  (66 ms, 28%) and 274 ms on Fastify (103 ms, 38%); bundled 140 ms against 165 ms (26 ms, 15%) and
  193 ms (54 ms, 28%). Equal by the ranges: the bundle against Express, where one Leyyo run of 167
  ms passes Express's fastest 157 ms (Leyyo's other 19 are at most 146 ms). Node.js alone takes 24
  ms of each.
- **At 200 routes as built: equal with Express, and equal with Fastify by one run.** 248 ms
  (239–341) against 272 ms (261–319) on Express: Leyyo's median is 24 ms lower (9%) and three
  Leyyo runs (262, 277 and 341 ms) reach Express's range, so equal. Against Fastify's 328 ms
  (305–379) Leyyo's median is 80 ms lower (24%) and 19 of its 20 runs are at most 277 ms, under
  Fastify's fastest 305 ms; the run of 341 ms makes the ranges overlap, so the table says equal.
- **At 200 routes bundled: equal with Express, Leyyo lower than Fastify.** 186 ms (177–194)
  against 183 ms (176–210) on Express: NestJS's median is 3 ms lower (2%), the ranges overlap
  almost wholly, so equal. Against Fastify's 220 ms (213–310) Leyyo is 33 ms lower (15%), and the
  ranges do not overlap.
- **A route costs Leyyo more at the start.** 150 more routes add 77 ms to Leyyo as built and 47 ms
  bundled, 35 ms and 18 ms to NestJS on Express, 54 ms and 26 ms on Fastify: 512 µs and 312 µs a
  route against 232 µs and 119 µs (Express) and 359 µs and 176 µs (Fastify), 1.4 to 2.6 times as
  much. Leyyo's lead at 50 routes is what the framework and its packages cost less (143 package
  files of 8 packages against 1,062 of 85 and 1,331 of 47); between the medians it shrinks against
  Express from 66 ms to 24 ms as built and from 26 ms to nothing bundled (NestJS 3 ms lower at 200
  routes), against Fastify from 103 ms to 80 ms and from 54 ms to 33 ms. Only two sizes were
  measured, so nothing here says the cost is linear in between or beyond.
- **Bundling shortens every start, NestJS's more.** 31 ms and 61 ms on Leyyo (50 and 200 routes),
  72 ms and 89 ms on Express, 81 ms and 108 ms on Fastify: NestJS has more files to stop reading
  (1,125 modules become 356, Leyyo's 209 become one).
- **RSS: within 10 MB of Express, either way.** At 50 routes equal with Express (110 MB on both
  rows against 115 MB and 110 MB). Against Fastify at 50 routes Leyyo is 12 MB (10%) lower as
  built (110 MB against 122 MB, the ranges apart) and its median 11 MB (9%) lower bundled (110 MB
  against 121 MB): there Leyyo's highest run is 116.6 MB and Fastify's lowest 116.8 MB, and the
  command, which compares the ranges rounded to the megabyte, says equal. At 200 routes as built
  10 MB (8%) over Express (135 MB against 124 MB, NestJS lower, the ranges apart by 3 MB); bundled
  equal with Express (129 MB against 122 MB, Leyyo's median 7 MB higher, the ranges overlapping);
  equal with Fastify (142 MB, 138 MB). A route adds 166 KB and 132 KB of RSS on Leyyo, 65 KB and
  87 KB on Express, 134 KB and 117 KB on Fastify.
- **Heap after the start: Leyyo is lower in every cell, by less at 200 routes.** At 50 routes 18.9
  MB against 23.0 MB (Express) and 27.0 MB (Fastify) as built, 15.2 MB against 19.5 MB and 20.8 MB
  bundled: 4.1 to 8.1 MB less (18 to 30%). At 200 routes 26.0 MB against 26.5 MB and 31.1 MB, 20.5
  MB against 22.1 MB and 24.2 MB: 0.4 MB (2%) and 1.6 MB (7%) less than Express, 5.1 MB and 3.7 MB
  (16%, 15%) less than Fastify. A route keeps 48.7 KB and 36.7 KB of heap on Leyyo, 23.5 KB and
  17.9 KB on Express, 28.3 KB and 23.1 KB on Fastify: 1.6 to 2.1 times as much on Leyyo.
- **Heap after every route answered once.** Leyyo 4.1 to 7.6 MB lower at 50 routes (17 to 27%). At
  200 routes as built NestJS on Express is 0.3 MB lower (28.0 MB against 28.3 MB, 1%); bundled
  Leyyo is 0.8 MB (3%) lower than Express, and 3.8 MB and 2.4 MB (12%, 9%) lower than Fastify.
  Calling every route once adds 1.2 MB at 50 routes and 2.3 MB at 200 on Leyyo, 1.1 to 1.2 MB and
  1.5 to 1.6 MB on Express, 0.7 to 0.8 MB and 1.0 MB on Fastify.
- **First `POST /bikes`: Leyyo's median is lower in every cell, by 0.8 to 3.5 ms; apart from
  Express in all four cells, equal with Fastify in all four.** 1.8 to 2.0 ms on Leyyo, 4.1 to 5.4
  ms on Express (2.3 to 3.5 ms more, Leyyo 56 to 66% lower, the ranges apart), 2.8 to 3.0 ms on
  Fastify (0.8 to 1.2 ms more, 29 to 40%). Against Fastify each cell is equal through one Leyyo
  run (2.6 to 2.8 ms) that reaches Fastify's fastest (2.5 to 2.7 ms). The number of routes does
  not change it on any row. It is paid once per process.
- **First `GET` of every list: NestJS is lower; by the ranges six of the eight cells are apart.**
  Ten lists take 8.4 ms and 8.8 ms on Leyyo, 4.6 ms on both rows of Express, 3.6 ms on both of
  Fastify; forty lists 26.1 ms and 25.2 ms against 15.3 ms and 14.4 ms and against 10.7 ms and
  10.6 ms. Leyyo takes 1.7 to 1.9 times Express's time and 2.4 to 2.5 times Fastify's: 0.63 to
  0.88 ms for the first call of a list against 0.36 to 0.46 ms and 0.26 to 0.36 ms, 3.8 to 5.2 ms
  more over ten lists and 11 to 15 ms more over forty, once per process. Equal by the ranges: the
  ten lists against Express, as built (two Express runs of 8.2 ms and 8.7 ms reach Leyyo's
  fastest 7.2 ms, the other 18 are at most 6.1 ms) and bundled (one Express run of 8.0 ms, the
  others at most 5.7 ms). The two lists are not the same work (Leyyo's reads a `PageQuery` and
  answers a page, NestJS's returns the array, see "The rows"); what part of the difference that
  is was not measured.
- **Start and first calls together.** At 200 routes as built, the start, the first `POST` and the
  forty first lists sum to about 276 ms on Leyyo, 293 ms on Express and 341 ms on Fastify (medians
  added, not a measured row); bundled about 214 ms, 202 ms and 233 ms. Against Express that is 17
  ms less as built and 12 ms more bundled, both smaller than the ranges of the starts: equal.
  Against Fastify Leyyo's sums are 66 ms and 20 ms lower.
- **Modules and output.** A start of the `tsc` output loads 209 and 389 files on Leyyo, 1,125 and
  1,305 on Express, 1,394 and 1,574 on Fastify; a Leyyo bundle is one module, a NestJS bundle 356
  (itself and 355 files of the four packages beside it). Leyyo writes 4 lines (1.0 KB) at both
  sizes, NestJS 75 lines (7.4 KB) and 285 lines (28.2 KB).
- **What is deployed.** Leyyo installs 29 production packages in 8.3 MB, NestJS 164 in 38.2 MB
  (Express and Fastify together). Leyyo's `dist/` is larger, 1.9 MB against 0.5 MB, and its bundle
  grows more with the routes: 2.05 MB to 2.86 MB (about 5.5 KB a route) against 2.82 MB to 3.03 MB
  on Express and 5.16 MB to 5.37 MB on Fastify (about 1.4 KB a route). Beside the bundle Leyyo
  deploys 0.1 MB of assets, NestJS 16.4 MB of class-validator, class-transformer and theirs.
- **Against the two runs before it.** The run an hour earlier, on the same versions, had single
  slow runs of up to 577 ms in the starts; its medians of the starts were 6 to 14 ms higher on
  every row of both sides, and no row of the times and of the RSS left its range between the two.
  Ten verdicts differ. Apart here, equal there: the start of the `tsc` output at 50 routes
  against Express and of both bundles against Fastify, the first `POST` against Express in three
  cells (all but the `tsc` output at 50 routes), the first `GET` of the lists of the bundle at 200
  routes against Express and of the `tsc` output at both sizes against Fastify. Equal here, apart
  there: RSS of the bundle at 50 routes against Fastify. The other verdicts are the same in both,
  among them every "equal" of the start against Express but the one named, and the four cells
  where NestJS is apart and lower (RSS at 200 routes as built against Express, the forty lists as
  built against Express, the lists of both bundles against Fastify). The run before those, on
  `@leyyo/core` 2.0.170 and `@leyyo/server` 2.0.82, differs from this one in seven verdicts (the
  start of the bundle at 50 routes against Express and of the `tsc` output at 200 routes against
  Fastify, RSS of the bundle at 50 routes and the first `POST` of both bundles against Fastify, the lists of the bundle at 50
  routes against Express and at 200 routes against Fastify) and in no row beyond its range: the
  medians of the starts were 177, 257, 137 and 184 ms on Leyyo then and moved by −10 to +3 ms,
  NestJS's, on the same packages, by −9 to −1 ms. Nothing here says the start changed between the
  two versions.
- **Single runs apart from the others.** In the starts: Leyyo as built 341 ms at 200 routes (the
  other 19 at most 277 ms), the Leyyo bundle 167 ms at 50 routes (the others at most 146 ms), the
  Fastify bundle 274 ms at 50 routes and 310 ms at 200 routes (the others at most 204 ms and 239
  ms). The medians do not move with them; the ranges do. Seven "equal" cells rest on one run each:
  two starts (the `tsc` output at 200 routes against Fastify, the bundle at 50 routes against
  Express), the four first `POST`s against Fastify and the ten lists of the bundle against
  Express.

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
- **Ahead: what a route costs at the start.** 232 µs and 119 µs a route on Express and 359 µs and
  176 µs on Fastify (as built, bundled) against Leyyo's 512 µs and 312 µs; in RSS 65 KB and 87 KB
  (Express) and 134 KB and 117 KB (Fastify) against 166 KB and 132 KB; in heap after the start 23.5
  KB and 17.9 KB (Express) and 28.3 KB and 23.1 KB (Fastify) against 48.7 KB and 36.7 KB.
- **Ahead: RSS at 200 routes as built on Express.** 124 MB (122–129) against 135 MB (132–141): 10
  MB, 8%.
- **Ahead, by 0.3 MB: the heap after every route answered once at 200 routes as built on
  Express.** 28.0 MB against 28.3 MB (1%).
- **Ahead: the first `GET` of the lists.** Forty lists in 15.3 ms and 14.4 ms on Express and 10.7
  ms and 10.6 ms on Fastify against Leyyo's 26.1 ms and 25.2 ms; ten lists in 4.6 ms and in 3.6 ms
  against 8.4 ms and 8.8 ms (equal by the ranges in two of the eight cells: the ten lists against
  Express, as built and bundled).
- **Ahead: what bundling gains, and the size of `dist/`.** Bundling takes 72 to 108 ms off a
  NestJS start and 31 to 61 ms off Leyyo's; `dist/` is 0.5 MB against 1.9 MB, and 150 more routes
  add 0.21 MB to a NestJS bundle and 0.81 MB to Leyyo's.
- **Equal: the start against Express in three of the four cells.** At 200 routes as built (248 ms
  against 272 ms, Leyyo's median 24 ms lower) and bundled (186 ms against 183 ms, NestJS's median
  3 ms lower), and the bundle at 50 routes (140 ms against 165 ms, through one Leyyo run). With
  the first `POST` and the forty first lists added, about 276 ms against 293 ms as built and about
  214 ms against 202 ms bundled at 200 routes.
- **Equal by one run: the start at 200 routes as built against Fastify** (248 ms against 328 ms;
  one Leyyo run of 341 ms, the others at most 277 ms).
- **Equal: RSS** at 50 routes against Express, at 200 routes bundled against Express (129 MB
  against 122 MB, the ranges overlapping), at 200 routes against Fastify, and by the rounded
  ranges the bundle at 50 routes against Fastify (110 MB against 121 MB); **the first `POST`**
  against Fastify in all four cells, through one Leyyo run each (Leyyo's median 0.8 to 1.2 ms
  lower).
- **Leyyo ahead, for the record:** the start of the `tsc` output at 50 routes (66 ms under
  Express, 103 ms under Fastify) and of both bundles against Fastify (54 ms and 33 ms), RSS at 50
  routes as built against Fastify (12 MB), the heap after the start in every cell (0.4 to 8.1 MB),
  the first `POST` against Express in all four cells (2.3 to 3.5 ms).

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
