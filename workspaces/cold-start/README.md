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
The measurement of 2026-12-10 ("Results") ran on `@leyyo/core` 2.0.170, `@leyyo/server` 2.0.82,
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

Measured on 2026-12-10: Node.js 24.22.1, darwin arm64, Apple M3 Max; `@leyyo/core` 2.0.170, `@leyyo/server` 2.0.82, `@leyyo/server-node` 2.0.25; `@nestjs/core` 12.6.3 on Express 5.3.0 and on Fastify 5.12.8, class-validator 0.15.1; TypeScript 6.0.3, esbuild 0.28.2; 20 fresh processes per row for the times and the RSS, 10 more for the heap, the modules and the output; median (min–max), a single value when every run gave the same. Every run: `results/cold-start-2026-12-10.json`. The run took 123 s. The machine was not idle: its load average was about 9 at the start and about 12 at the end of the run, on 16 cores. It is the second run of that day. The first ran on `@leyyo/core` 2.0.168, `@leyyo/server` 2.0.78 and `@leyyo/server-node` 2.0.23 at a load average of about 6 and is the earlier version of the same file in the history of the repository; what differs between the two is the last but one point of "What the numbers say".

#### Process start to the first answer

| Row                             | 50 routes        | 200 routes       | 200 against 50 (medians) | Per route more |
| ------------------------------- | ---------------- | ---------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 177 ms (166–217) | 257 ms (240–283) | +80 ms                   | +535 µs        |
| Leyyo, esbuild bundle           | 137 ms (132–150) | 184 ms (178–197) | +47 ms                   | +316 µs        |
| NestJS, Express, `tsc` output   | 241 ms (226–294) | 277 ms (260–325) | +35 ms                   | +237 µs        |
| NestJS, Express, esbuild bundle | 171 ms (157–188) | 189 ms (180–205) | +18 ms                   | +122 µs        |
| NestJS, Fastify, `tsc` output   | 277 ms (263–420) | 329 ms (301–450) | +52 ms                   | +344 µs        |
| NestJS, Fastify, esbuild bundle | 202 ms (189–263) | 225 ms (211–246) | +23 ms                   | +152 µs        |

Node.js alone (`node -e ""`, the spawn to the exit): 25 ms (23–28).

#### RSS at the first answer (`ps`)

| Row                             | 50 routes        | 200 routes       | 200 against 50 (medians) | Per route more |
| ------------------------------- | ---------------- | ---------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 113 MB (108–116) | 136 MB (132–141) | +23 MB                   | +158.5 KB      |
| Leyyo, esbuild bundle           | 110 MB (106–114) | 131 MB (127–138) | +21 MB                   | +141.7 KB      |
| NestJS, Express, `tsc` output   | 116 MB (112–119) | 127 MB (123–131) | +11 MB                   | +73.5 KB       |
| NestJS, Express, esbuild bundle | 112 MB (108–117) | 124 MB (122–130) | +12 MB                   | +83.0 KB       |
| NestJS, Fastify, `tsc` output   | 123 MB (121–127) | 142 MB (137–146) | +19 MB                   | +128.6 KB      |
| NestJS, Fastify, esbuild bundle | 123 MB (117–128) | 139 MB (135–144) | +15 MB                   | +103.9 KB      |

#### Heap after the start, after `gc()`

| Row                             | 50 routes           | 200 routes          | 200 against 50 (medians) | Per route more |
| ------------------------------- | ------------------- | ------------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 18.9 MB (18.8–18.9) | 26.0 MB             | +7.1 MB                  | +48.7 KB       |
| Leyyo, esbuild bundle           | 15.1 MB (15.1–15.2) | 20.5 MB (20.5–20.6) | +5.4 MB                  | +36.7 KB       |
| NestJS, Express, `tsc` output   | 23.0 MB             | 26.5 MB             | +3.4 MB                  | +23.5 KB       |
| NestJS, Express, esbuild bundle | 19.5 MB             | 22.1 MB (22.1–22.2) | +2.6 MB                  | +17.9 KB       |
| NestJS, Fastify, `tsc` output   | 27.0 MB             | 31.1 MB (31.0–31.2) | +4.1 MB                  | +28.0 KB       |
| NestJS, Fastify, esbuild bundle | 20.8 MB             | 24.2 MB             | +3.4 MB                  | +23.1 KB       |

#### Heap after every route answered once, after `gc()`

| Row                             | 50 routes | 200 routes          | 200 against 50 (medians) | Per route more |
| ------------------------------- | --------- | ------------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 20.1 MB   | 28.2 MB (28.2–28.3) | +8.2 MB                  | +55.7 KB       |
| Leyyo, esbuild bundle           | 16.4 MB   | 22.8 MB             | +6.4 MB                  | +43.8 KB       |
| NestJS, Express, `tsc` output   | 24.2 MB   | 28.0 MB             | +3.8 MB                  | +26.2 KB       |
| NestJS, Express, esbuild bundle | 20.6 MB   | 23.6 MB             | +3.0 MB                  | +20.6 KB       |
| NestJS, Fastify, `tsc` output   | 27.7 MB   | 32.1 MB             | +4.4 MB                  | +30.0 KB       |
| NestJS, Fastify, esbuild bundle | 21.6 MB   | 25.2 MB             | +3.6 MB                  | +24.7 KB       |

#### First `POST /bikes`

| Row                             | 50 routes        | 200 routes       | 200 against 50 (medians) | Per route more |
| ------------------------------- | ---------------- | ---------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 2.0 ms (1.6–2.6) | 1.9 ms (1.5–2.6) | −0.0 ms                  | −0 µs          |
| Leyyo, esbuild bundle           | 1.8 ms (1.4–2.4) | 1.9 ms (1.5–2.5) | +0.1 ms                  | +0 µs          |
| NestJS, Express, `tsc` output   | 5.4 ms (4.9–7.5) | 5.6 ms (5.1–6.1) | +0.2 ms                  | +1 µs          |
| NestJS, Express, esbuild bundle | 4.3 ms (3.8–5.3) | 4.4 ms (3.8–5.8) | +0.1 ms                  | +1 µs          |
| NestJS, Fastify, `tsc` output   | 3.1 ms (2.6–3.6) | 3.0 ms (2.6–3.4) | −0.0 ms                  | −0 µs          |
| NestJS, Fastify, esbuild bundle | 3.1 ms (2.5–3.8) | 3.0 ms (2.7–7.7) | −0.1 ms                  | −1 µs          |

#### First `GET` of every list (10 or 40 requests)

| Row                             | 50 routes         | 200 routes          | 200 against 50 (medians) | Per route more |
| ------------------------------- | ----------------- | ------------------- | ------------------------ | -------------- |
| Leyyo, `tsc` output             | 9.1 ms (7.2–12.3) | 27.7 ms (23.9–36.5) | +18.6 ms                 | +124 µs        |
| Leyyo, esbuild bundle           | 8.2 ms (7.6–12.4) | 29.0 ms (24.5–40.0) | +20.7 ms                 | +138 µs        |
| NestJS, Express, `tsc` output   | 4.7 ms (4.0–8.1)  | 15.2 ms (13.6–21.4) | +10.4 ms                 | +70 µs         |
| NestJS, Express, esbuild bundle | 5.3 ms (3.6–7.4)  | 15.4 ms (13.3–21.7) | +10.1 ms                 | +67 µs         |
| NestJS, Fastify, `tsc` output   | 3.8 ms (3.4–4.9)  | 11.4 ms (9.5–13.0)  | +7.6 ms                  | +50 µs         |
| NestJS, Fastify, esbuild bundle | 3.9 ms (3.2–6.0)  | 12.0 ms (9.4–33.5)  | +8.1 ms                  | +54 µs         |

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

| Leyyo against NestJS, Express                      | `tsc` output, 50 routes   | `tsc` output, 200 routes | Bundle, 50 routes     | Bundle, 200 routes     |
| -------------------------------------------------- | ------------------------- | ------------------------ | --------------------- | ---------------------- |
| Process start to the first answer                  | +27% (+4 to +44)          | equal (+7%, −9 to +26)   | +20% (+4 to +30)      | equal (+3%, −9 to +13) |
| RSS at the first answer (`ps`)                     | equal (+3%, −3 to +10)    | −7% (−15 to −1)          | equal (+2%, −5 to +9) | equal (−5%, −13 to +2) |
| Heap after the start, after `gc()`                 | +18%                      | +2%                      | +22%                  | +7%                    |
| Heap after every route answered once, after `gc()` | +17%                      | −1%                      | +21% (+20 to +21)     | +3% (+3 to +4)         |
| First `POST /bikes`                                | +63% (+47 to +78)         | +65% (+49 to +75)        | +58% (+38 to +74)     | +57% (+35 to +73)      |
| First `GET` of every list (10 or 40 requests)      | equal (−93%, −205 to +11) | −83% (−169 to −12)       | −56% (−247 to −2)     | −88% (−200 to −13)     |

| Leyyo against NestJS, Fastify                      | `tsc` output, 50 routes | `tsc` output, 200 routes | Bundle, 50 routes   | Bundle, 200 routes         |
| -------------------------------------------------- | ----------------------- | ------------------------ | ------------------- | -------------------------- |
| Process start to the first answer                  | +36% (+17 to +61)       | +22% (+6 to +47)         | +32% (+21 to +50)   | +18% (+7 to +27)           |
| RSS at the first answer (`ps`)                     | +9% (+4 to +15)         | equal (+4%, −3 to +10)   | +11% (+3 to +17)    | equal (+6%, −2 to +12)     |
| Heap after the start, after `gc()`                 | +30%                    | +16% (+16 to +17)        | +27%                | +15%                       |
| Heap after every route answered once, after `gc()` | +28%                    | +12%                     | +24%                | +10% (+9 to +10)           |
| First `POST /bikes`                                | equal (+36%, −1 to +55) | equal (+37%, +2 to +54)  | +41% (+5 to +63)    | +37% (+7 to +80)           |
| First `GET` of every list (10 or 40 requests)      | −137% (−258 to −49)     | −143% (−284 to −85)      | −111% (−284 to −26) | equal (−141%, −327 to +27) |

#### What is deployed

| Side            | Production packages | `node_modules`         | `dist/` (both sizes, with source maps) | Bundle, 50 routes | Bundle, 200 routes |
| --------------- | ------------------- | ---------------------- | -------------------------------------- | ----------------- | ------------------ |
| Leyyo           | 29                  | 8.2 MB (1,049 files)   | 1.9 MB (576 files)                     | 2.04 MB           | 2.86 MB            |
| NestJS, Express | 164                 | 38.2 MB (10,300 files) | 0.5 MB (494 files)                     | 2.82 MB           | 3.03 MB            |
| NestJS, Fastify | 164                 | 38.2 MB (10,300 files) | 0.5 MB (494 files)                     | 5.16 MB           | 5.37 MB            |

Beside its bundles Leyyo deploys the assets of its packages (`leyyo-build assets`): 0.1 MB (72 files). NestJS deploys the packages left out of its bundles, class-validator and class-transformer with theirs (@types/validator@13.15.10, class-transformer@0.5.1, class-validator@0.15.1, libphonenumber-js@1.13.17, validator@13.15.35): 16.4 MB (2,603 files). The NestJS installation is one for both platforms (Express and Fastify are both dependencies of the application).

The files and lines each side writes, which the command prints as its last table, are the table
of "What each side writes" above.

### What the numbers say

- **Process start to the first answer, 50 routes: Leyyo is lower on every row.** As `tsc` builds
  it 177 ms against 241 ms on Express (64 ms, 27%) and 277 ms on Fastify (100 ms, 36%); bundled 137
  ms against 171 ms (34 ms, 20%) and 202 ms (65 ms, 32%). Node.js alone takes 25 ms of each.
- **At 200 routes as built: equal with Express, Leyyo lower than Fastify.** 257 ms (240–283)
  against 277 ms (260–325) on Express: Leyyo's median is 19 ms lower (7%) and the ranges overlap,
  so equal. Against Fastify's 329 ms (301–450) Leyyo is 72 ms lower (22%), and the ranges do not
  overlap.
- **At 200 routes bundled: equal with Express, Leyyo lower than Fastify.** 184 ms (178–197)
  against 189 ms (180–205) on Express: 5 ms between the medians (3%), the ranges overlap almost
  wholly, so equal. Against Fastify's 225 ms (211–246) Leyyo is 41 ms lower (18%), and the ranges
  do not overlap.
- **A route costs Leyyo more at the start.** 150 more routes add 80 ms to Leyyo as built and 47 ms
  bundled, 35 ms and 18 ms to NestJS on Express, 52 ms and 23 ms on Fastify: 535 µs and 316 µs a
  route against 237 µs and 122 µs (Express) and 344 µs and 152 µs (Fastify), 1.6 to 2.6 times as
  much. Leyyo's lead at 50 routes is what the framework and its packages cost less (143 package
  files of 8 packages against 1,062 of 85 and 1,331 of 47); against Express it shrinks from 64 ms
  to 19 ms as built and from 34 ms to 5 ms bundled, both within the ranges at 200 routes, against
  Fastify from 100 ms to 72 ms and from 65 ms to 41 ms. Only two sizes were measured, so nothing
  here says the cost is linear in between or beyond.
- **Bundling shortens every start, NestJS's more.** 40 ms and 73 ms on Leyyo (50 and 200 routes),
  70 ms and 88 ms on Express, 75 ms and 104 ms on Fastify: NestJS has more files to stop reading
  (1,125 modules become 356, Leyyo's 209 become one).
- **RSS: within 9 MB of Express, either way.** At 50 routes equal with Express (113 MB and 110 MB
  against 116 MB and 112 MB) and 10 MB and 13 MB (9%, 11%) under Fastify (123 MB on both rows). At
  200 routes as built 9 MB (7%) over Express (136 MB against 127 MB, NestJS lower, the ranges
  apart by 1 MB); bundled equal with Express (131 MB against 124 MB, Leyyo's median 6 MB higher,
  the ranges overlapping); equal with Fastify (142 MB, 139 MB). A route adds 159 KB and 142 KB of
  RSS on Leyyo, 74 KB and 83 KB on Express, 129 KB and 104 KB on Fastify.
- **Heap after the start: Leyyo is lower in every cell, by less at 200 routes.** At 50 routes 18.9
  MB against 23.0 MB (Express) and 27.0 MB (Fastify) as built, 15.1 MB against 19.5 MB and 20.8 MB
  bundled: 4.1 to 8.1 MB less (18 to 30%). At 200 routes 26.0 MB against 26.5 MB and 31.1 MB, 20.5
  MB against 22.1 MB and 24.2 MB: 0.5 MB (2%) and 1.6 MB (7%) less than Express, 5.1 MB and 3.7 MB
  (16%, 15%) less than Fastify. A route keeps 48.7 KB and 36.7 KB of heap on Leyyo, 23.5 KB and
  17.9 KB on Express, 28.0 KB and 23.1 KB on Fastify: 1.6 to 2.1 times as much on Leyyo.
- **Heap after every route answered once.** Leyyo 4.1 to 7.6 MB lower at 50 routes (17 to 28%). At
  200 routes as built NestJS on Express is 0.2 MB lower (28.0 MB against 28.2 MB, 1%); bundled
  Leyyo is 0.8 MB (3%) lower than Express, and 3.9 MB and 2.4 MB (12%, 10%) lower than Fastify.
  Calling every route once adds 1.2 to 1.3 MB at 50 routes and 2.2 to 2.3 MB at 200 on Leyyo, 1.1
  to 1.2 MB and 1.5 MB on Express, 0.7 to 0.8 MB and 1.0 MB on Fastify.
- **First `POST /bikes`: Leyyo's median is lower in every cell, by 1.1 to 3.7 ms; two of the eight
  cells are equal by their ranges.** 1.8 to 2.0 ms on Leyyo, 4.3 to 5.6 ms on Express (2.5 to 3.7
  ms more, Leyyo 57 to 65% lower, the ranges apart in all four cells), 3.0 to 3.1 ms on Fastify
  (1.1 to 1.3 ms more, 36 to 41%). Equal, since the ranges touch: the `tsc` output against Fastify
  at 50 and at 200 routes (Leyyo's slowest 2.6 ms, Fastify's fastest 2.6 ms). The number of routes
  does not change it on any row. It is paid once per process.
- **First `GET` of every list: NestJS is lower.** Ten lists take 9.1 ms and 8.2 ms on Leyyo, 4.7
  ms and 5.3 ms on Express, 3.8 ms and 3.9 ms on Fastify; forty lists 27.7 ms and 29.0 ms against
  15.2 ms and 15.4 ms and against 11.4 ms and 12.0 ms. Leyyo takes 1.6 to 1.9 times Express's time
  (equal for the `tsc` output at 50 routes, where one Express run of 8.1 ms reaches Leyyo's range)
  and 2.1 to 2.4 times Fastify's (equal for the bundle at 200 routes, where one Fastify run of
  33.5 ms overlaps Leyyo's range; its other 19 are at most 15.0 ms): 0.69 to 0.91 ms for the first
  call of a list against 0.38 to 0.53 ms and 0.28 to 0.39 ms, 3 to 5 ms more over ten lists and 13
  to 17 ms more over forty, once per process. The two lists are not the same work (Leyyo's reads a
  `PageQuery` and answers a page, NestJS's returns the array, see "The rows"); what part of the
  difference that is was not measured.
- **Start and first calls together.** At 200 routes as built, the start, the first `POST` and the
  forty first lists sum to about 287 ms on Leyyo, 298 ms on Express and 343 ms on Fastify (medians
  added, not a measured row); bundled about 215 ms, 209 ms and 240 ms. Against Express that is 11
  ms less as built and 6 ms more bundled, both smaller than the ranges of the starts: equal.
  Against Fastify Leyyo is 56 ms and 25 ms lower.
- **Modules and output.** A start of the `tsc` output loads 209 and 389 files on Leyyo, 1,125 and
  1,305 on Express, 1,394 and 1,574 on Fastify; a Leyyo bundle is one module, a NestJS bundle 356
  (itself and 355 files of the four packages beside it). Leyyo writes 4 lines (1.0 KB) at both
  sizes, NestJS 75 lines (7.4 KB) and 285 lines (28.2 KB).
- **What is deployed.** Leyyo installs 29 production packages in 8.2 MB, NestJS 164 in 38.2 MB
  (Express and Fastify together). Leyyo's `dist/` is larger, 1.9 MB against 0.5 MB, and its bundle
  grows more with the routes: 2.04 MB to 2.86 MB (about 5.5 KB a route) against 2.82 MB to 3.03 MB
  on Express and 5.16 MB to 5.37 MB on Fastify (about 1.4 KB a route). Beside the bundle Leyyo
  deploys 0.1 MB of assets, NestJS 16.4 MB of class-validator, class-transformer and theirs.
- **Against the first run of the day (`@leyyo/server` 2.0.78, `@leyyo/core` 2.0.168).** The NestJS
  packages are the same in both runs, so its rows show what two runs differ by on their own: the
  eight starts moved by 0 to 7 ms (245, 284, 171, 190, 282, 327, 196 and 225 ms then; the largest
  moves 284 to 277 ms and 196 to 202 ms), the cost of a route by up to 43 µs in either direction
  (Fastify: 301 to 344 µs as built, 195 to 152 µs bundled), the RSS by 1 to 3 MB; Node.js alone
  took 25 ms (23–28) in both. Leyyo's rows:
  - _The start at 200 routes is shorter._ Bundled 213 ms (206–237) then, 184 ms (178–197) now: 29
    ms, 14%, the ranges of the two runs apart. As built 281 ms (264–303) then, 257 ms (240–283)
    now: 24 ms, 9%, the ranges overlapping. A route cost 654 µs and 434 µs then, 535 µs and 316 µs
    now (119 µs and 118 µs less).
  - _The start at 50 routes._ As built 183 ms then, 177 ms now: unchanged (6 ms, inside what the
    NestJS rows moved by). Bundled 148 ms (144–163) then, 137 ms (132–150) now: 11 ms less, the
    ranges overlapping.
  - _Two verdicts of the bundle at 200 routes changed with it._ Against Express NestJS was 12%
    lower with the ranges apart (190 ms against 213 ms); now equal (189 ms against 184 ms).
    Against Fastify it was equal (225 ms against 213 ms); now Leyyo is 18% lower with the ranges
    apart.
  - _RSS._ As built 114 MB and 139 MB then, 113 MB and 136 MB now: unchanged. Bundled 116 MB and
    140 MB then, 110 MB and 131 MB now (6 MB and 9 MB less, the ranges of the two runs
    overlapping), so the bundle at 200 routes went from 11% over Express to equal. RSS moves with
    what else the machine does, and the two runs had different loads.
  - _The heap is 0.1 to 0.3 MB higher in every Leyyo cell_ (18.7, 25.7, 15.0 and 20.3 MB after the
    start then), with 143 package files loaded against 139; NestJS's heap is the same to 0.1 MB.
    At 200 routes as built, after every route answered once, that turns "equal with Express" (28.0
    MB on both) into 0.2 MB for NestJS.
  - _Unchanged:_ the first `POST` (1.9 to 2.1 ms then), the first `GET` of the lists (9.2 ms and
    9.6 ms, 29.8 ms and 29.5 ms then; NestJS's lead there is as it was), the heap a route keeps
    (48.3 KB and 36.3 KB then).
- **Single runs apart from the others.** The upper ends of several start ranges are single runs:
  Fastify as built 420 ms and 343 ms at 50 routes (the other 18 at most 304 ms) and 450 ms and 389
  ms at 200 routes (the others at most 345 ms), the Fastify bundle 263 ms and 238 ms at 50 routes
  (the others at most 211 ms), Express as built 294 ms at 50 routes (the others at most 268 ms),
  Leyyo as built 217 ms at 50 routes (the others at most 196 ms). In the first calls: one Fastify
  pass over the forty lists of 33.5 ms and one Fastify `POST` of 7.7 ms (both the bundle at 200
  routes). The medians do not move with them; the ranges do, and one "equal" cell (the forty lists
  of the bundle against Fastify) rests on a single run.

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
- **Ahead: what a route costs at the start.** 237 µs and 122 µs a route on Express and 344 µs and
  152 µs on Fastify (as built, bundled) against Leyyo's 535 µs and 316 µs; in RSS 74 KB and 83 KB
  (Express) and 129 KB and 104 KB (Fastify) against 159 KB and 142 KB; in heap after the start 23.5
  KB and 17.9 KB (Express) and 28.0 KB and 23.1 KB (Fastify) against 48.7 KB and 36.7 KB.
- **Ahead: RSS at 200 routes as built on Express.** 127 MB (123–131) against 136 MB (132–141): 9
  MB, 7%.
- **Ahead, by 0.2 MB: the heap after every route answered once at 200 routes as built on
  Express.** 28.0 MB against 28.2 MB (1%).
- **Ahead: the first `GET` of the lists.** Forty lists in 15.2 ms and 15.4 ms on Express and 11.4
  ms and 12.0 ms on Fastify against Leyyo's 27.7 ms and 29.0 ms; ten lists in 4.7 ms and 5.3 ms
  and in 3.8 ms and 3.9 ms against 9.1 ms and 8.2 ms (equal by the ranges in two of the eight
  cells: the `tsc` output at 50 routes against Express, the bundle at 200 routes against Fastify).
- **Ahead: what bundling gains, and the size of `dist/`.** Bundling takes 70 to 104 ms off a
  NestJS start and 40 to 73 ms off Leyyo's; `dist/` is 0.5 MB against 1.9 MB, and 150 more routes
  add 0.21 MB to a NestJS bundle and 0.82 MB to Leyyo's.
- **Equal: the start at 200 routes against Express,** as built (257 ms against 277 ms) and bundled
  (184 ms against 189 ms), the ranges overlapping in both. With the first `POST` and the forty
  first lists added, about 287 ms against 298 ms and about 215 ms against 209 ms.
- **Equal: RSS** at 50 routes against Express, at 200 routes bundled against Express (131 MB
  against 124 MB, the ranges overlapping) and at 200 routes against Fastify; **the first `POST`**
  in two cells, where the ranges touch (the `tsc` output against Fastify at 50 and at 200 routes).
- **Leyyo ahead, for the record:** the start at 50 routes (64 ms and 34 ms under Express, 100 ms
  and 65 ms under Fastify) and at 200 routes against Fastify (72 ms as built, 41 ms bundled), RSS
  at 50 routes against Fastify (10 MB and 13 MB), the heap after the start in every cell (0.5 to
  8.1 MB), the first `POST` in the other six cells (1.1 to 3.7 ms).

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
