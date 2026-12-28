# Zero to the first endpoint

From an empty folder to an own endpoint that answers 200, on NestJS 12 and on Leyyo (nvl-51):
`nest new` next to `npm create @leyyo`, what each writes and installs, the first 200 of the new
project, then `GET /bikes` added by the generator of each side (`nest generate resource`,
`leyyo generate resource`) and asked until it answers 200. The suite runs every command of the
tables in a temporary folder outside the repository, as real processes with the environment of a
terminal; nothing of what the scaffolders write is kept here.

```sh
NVL_FIRST_ENDPOINT=1 npm test -w @leyyo/vs-nest-first-endpoint
```

It needs the npm registry and the registry of the `@leyyo` scope, and takes about a minute, so
every test is skipped without `NVL_FIRST_ENDPOINT=1`. It needs no container.

Tested (2026-12-04): Node.js 26.12.1, npm 11.20.0; `@nestjs/cli` 12.0.15 with
`@nestjs/schematics` 12.0.17, which installed `@nestjs/core`, `@nestjs/common` and
`@nestjs/platform-express` 12.6.3, `@nestjs/observe` 0.3.30, `@nestjs/mau` 0.2.9,
`@nestjs/mapped-types` 12.0.1, TypeScript 6.0.3, Vitest 4.1.12, oxlint 1.96.0; `@leyyo/create`
2.0.52 with `@leyyo/cli` 2.0.112 and `@leyyo/cli-runner` 2.0.75, which installed `@leyyo/core`
2.0.165, `@leyyo/server` 2.0.75 on `@leyyo/server-node` 2.0.22, `@leyyo/common-http` 2.0.67,
`@leyyo/security` 2.0.33, `@leyyo/build` 2.0.57, `@leyyo/test` 2.0.36, TypeScript 6.0.3, Vitest
5.1.2. The two scaffolders are pinned to these releases in the suite; the packages they install
are the newest their ranges allow. Four results changed with the releases and say so: up to
`@leyyo/create` 2.0.48 (`@leyyo/cli` 2.0.108) the first `npm run check` failed and the generator
left `src/main.ts` as it was, up to `@leyyo/cli` 2.0.110 the check failed right after the
generator when no `npm run dev` was running, and up to `@leyyo/cli` 2.0.111 (`@leyyo/create`
2.0.51) the generated controller had no line that says its routes are still closed.

Again on 2026-12-14 with `@leyyo/create` 2.0.65 (`@leyyo/cli` 2.0.125, `@leyyo/cli-runner`
2.0.78), which installed `@leyyo/core` 2.0.238, `@leyyo/server` 2.0.114 on `@leyyo/server-node`
2.0.29, `@leyyo/common-http` 2.0.76, `@leyyo/security` 2.0.36, `@leyyo/build` 2.0.63 and
`@leyyo/test` 2.0.38; the NestJS side as above. Since then the new project has no config class
of its own: the server reads `PORT` (8040 when it is not set), so the code is one file and 12
lines smaller. Its `.env` says `IS_LOCAL=true`, so the log is text lines on the developer machine,
`npm start` included, and the problems only a developer can fix are written to `.TODO.md`. With
`@leyyo/create` 2.0.64 that file was missing from the project's `.gitignore`: after `npm run dev`
and the generator wrote it, the project's own `npm run check` failed in Prettier (nvl-t509,
nvl-t515); 2.0.65 lists it. The counts of installed packages and the wall clock below are those
of 2026-12-04.

Again on 2026-12-26 with `@leyyo/create` 2.0.122 (`@leyyo/cli` 2.0.180), which installs the
packages itself after `git init`, as `nest new` does (nvl-1038): the `npm install` step is gone,
and the files the command leaves are 26 (the 24 it writes, the lock and `src/assets/leyyo/types.json`
of the `prepare` script). The new project names six runtime packages (`@leyyo/app-web` joined the
five) and its code is one line longer. `GET /bikes` of `npm run dev` answers its 500 with the
`chain` of the hidden error since `@leyyo/core` 2.0.305 (development only, nvl-1020), so the
caller reads `BikeController.list is not written yet` too (nvl-t511). The NestJS side as above.

## The shape of the topic

One workspace, `suite`: this topic has no hand-written application, the two applications are
written by the scaffolders at every run and deleted after it. What a developer writes by hand on
the way (four lines on the Leyyo side: two until the first 200, two to open the route in the built
application; none on the NestJS side) is in the suite as the edits it applies
(`suite/test/leyyo-journey.ts`).

The NestJS side is the documented one: the Nest CLI and its own schematics. The documentation
points to no community scaffolder for a new project, so there is no community row; the community
CRUD packages are measured in `../rules` and what the two resource generators write is compared
field by field in `../crud` (nvl-t342), which this topic does not repeat.

## `npm create leyyo` itself

The todo item names `npm create leyyo`. It cannot be run for Leyyo 2.x today (nvl-t502):

- On the default registry the name `create-leyyo` is version 4.1.53, the scaffolder of the
  earlier generation: it has no dependency on `@leyyo/create`. The suite reads that from the
  registry and does not run it.
- The 2.x `create-leyyo` (2.0.61, which runs `@leyyo/create` 2.0.65) is only on the registry of
  the `@leyyo` scope. `npm create leyyo velo-shop --registry <that registry>` stops with `E403`:
  `user … is not allowed to access package figlet`. That registry serves the `@leyyo` packages
  and `create-leyyo` only, and the scaffolder depends on packages of the public registry.

`npm create @leyyo velo-shop`, which the README of `create-leyyo` calls the same command, takes
`@leyyo/create` from the scope's registry and everything else from npm, and is what every row
below ran. When `create-leyyo` 2.x is on npm the two are one command.

## The steps to the first 200

What a developer types, in order. A prompt is a question the command asks at a terminal; the
suite answers each with a flag.

| Step                 | Leyyo                                                                                                       | NestJS                                                                        |
| -------------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| The tool             | nothing to install                                                                                          | `npm i -g @nestjs/cli` (the suite: `npx @nestjs/cli@12.0.15`)                 |
| The project          | `npm create @leyyo velo-shop`                                                                               | `nest new velo-shop`, 1 prompt (the package manager)                          |
|                      | `cd velo-shop`                                                                                              | `cd velo-shop`                                                                |
| The packages         | done by `npm create @leyyo` (since 2.0.122)                                                                 | done by `nest new`                                                            |
| The application      | `npm run dev`                                                                                               | `npm run start:dev` (`nest new` prints `npm run start`, which does not watch) |
| **The first 200**    | `GET /hello`: `"Hello from Leyyo!"` (nvl-t508)                                                              | `GET /`: `Hello World!` (nvl-t508)                                            |
| The endpoint         | `npx leyyo generate resource Bike --no-remote`                                                              | `nest generate resource bikes`, 2 prompts (the transport, CRUD entry points)  |
| `GET /bikes` now     | **500**; the log and the `chain` of the body: `BikeController.list is not written yet` (nvl-t509, nvl-t511) | **200** `This action returns all bikes` (nvl-t510)                            |
| By hand              | the body of `list` and its import, 2 lines in `src/bike.controller.ts`                                      | nothing                                                                       |
| **`GET /bikes` 200** | `{"items":[{"id":"b-1","name":"Roadster"}],"pagination":{}}` (nvl-t512)                                     | `This action returns all bikes` (nvl-t510)                                    |
| Commands typed       | 4 (5 up to `@leyyo/create` 2.0.121)                                                                         | 5 (4 with `npx`), and 3 prompts                                               |
| Lines by hand        | 2 added in 1 file, 4 of the stub removed (nvl-t512)                                                         | 0 (nvl-t510)                                                                  |

Since `@leyyo/cli` 2.0.110 the generator adds `import './bike.controller.ts';` to `src/main.ts`
itself (`changed file=src/main.ts`), so the route is there once the watcher has restarted. Up to
2.0.109 it was a 404 until that line was written by hand: three lines in two files in all.

Since `@leyyo/cli` 2.0.112 the generated controller carries one comment above its class,
`// TODO(leyyo): say who may call these routes: @Public() or a security rule` (nvl-t509). It
changes no row of the table: `GET /bikes` of `npm run dev` is the 500 of the stub as before, the
commands are the same five and the lines by hand the same two. What it changes is the next 500,
the one of the built application (nvl-t513, below): the file the developer has open to write the
body of `list` now says what is still missing, where up to 2.0.111 only the output of the
generator and the log of the built application said it.

`leyyo generate resource Bike` without `--no-remote` also writes a client of the contract
(`BikeRemote`, which imports `@leyyo/http`) and asks for that package
(`add the dependency @leyyo/http: npm i @leyyo/http`); a service that only serves the endpoint
needs neither, which is why every row here ran with `--no-remote` (`../crud` has the client).

The two 200s are not the same thing. The NestJS one is a line of text from a generated service
whose DTO and entity are empty classes; the Leyyo one is the list envelope of a typed contract
(`BikeDto` with `id` and `name`, the paging query, the five routes declared with their inputs and
outputs), and its body had to be written. `../crud` measures what each still needs for
validation, the document and a client.

## What each scaffolder writes

| What                      | Leyyo                                                                         | NestJS                                                                                                       | Test               |
| ------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------ |
| Files of the new project  | 24                                                                            | 63, of them 44 agent skills (22 in `.agents/skills`, the same 22 in `.claude/skills`)                        | nvl-t503, nvl-t504 |
| Without agent files       | 21 (`AGENTS.md`, `CLAUDE.md`, `.cursor/rules/leyyo.mdc` apart)                | 17 (`AGENTS.md`, `CLAUDE.md` and the skills apart)                                                           | nvl-t503, nvl-t504 |
| Application code          | 5 files, 36 lines (one is the generated `src/leyyo/gen/lazy.ts`, 1 line)      | 4 files, 45 lines                                                                                            | nvl-t505           |
| Tests                     | 1 file, 13 lines                                                              | 2 files, 42 lines (a unit test and an e2e test on supertest)                                                 | nvl-t505           |
| Installs the packages     | yes, after `git init` (since 2.0.122; up to 2.0.121 the next step it printed) | yes                                                                                                          | nvl-t503, nvl-t504 |
| `git init`                | yes, with a commit hook folder (`.githooks`)                                  | yes                                                                                                          | by hand            |
| Next steps printed        | `cd velo-shop`, `npm run dev`, `curl http://localhost:8040/hello`             | `cd velo-shop`, `npm run start`                                                                              | nvl-t503, nvl-t504 |
| Wired to a hosted service | nothing                                                                       | `@nestjs/observe` in `AppModule` with placeholder keys; it logs that no telemetry is sent until it is linked | by hand            |
| Scripts                   | `dev`, `build`, `start`, `test`, `lint`, `format` (a check), `check`, `fix`   | `start`, `start:dev`, `start:prod`, `build`, `deploy`, `test`, `test:e2e`, `lint`, `format` (it writes)      | by hand            |

Lines are code lines: no blank lines, no comments.

### The packages

| What                      | Leyyo                                                                                                                                          | NestJS                                                   | Test     |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | -------- |
| `dependencies`            | 6 (`@leyyo/app-web`, `common-http`, `core`, `security`, `server`, `server-node`)                                                               | 6                                                        | nvl-t506 |
| `devDependencies`         | 16                                                                                                                                             | 16                                                       | nvl-t506 |
| Packages installed (lock) | 315 (2026-12-26)                                                                                                                               | 387                                                      | nvl-t506 |
| `node_modules` (`du -sk`) | 205 MB (2026-12-26)                                                                                                                            | 170 MB                                                   | nvl-t506 |
| Run by `npm install`      | the `prepare` script (in the install of `npm create`): `leyyo extract`, which writes `src/assets/leyyo/types.json`, and the hook folder of git | nothing of the project                                   | nvl-t507 |
| Added by the generator    | none                                                                                                                                           | `@nestjs/mapped-types` (`"*"`), installed by the command | nvl-t510 |

The counts of installed packages and the megabytes are those of four runs on 2026-12-03 and four
on 2026-12-04, three of them with `@leyyo/create` 2.0.52 (the same in each); they move with every
release of a dependency, so the suite asserts only that NestJS installs more packages and that
both folders are between 50 and 500 MB.

## The generators

| What                           | `leyyo generate resource Bike --no-remote`                                                                                                                                                                                                                                                                       | `nest generate resource bikes --type rest --crud`          | Test               |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------ |
| Files                          | 6: contract, controller, DTO and a test of each                                                                                                                                                                                                                                                                  | 8: controller, service, module, 2 DTOs, entity and 2 specs | nvl-t509, nvl-t510 |
| Code                           | 3 files, 120 lines (the TODO line of the controller is a comment and not counted)                                                                                                                                                                                                                                | 6 files, 62 lines                                          | nvl-t509, nvl-t510 |
| Tests                          | 3 files, 27 lines                                                                                                                                                                                                                                                                                                | 2 files, 30 lines                                          | nvl-t509, nvl-t510 |
| Registered in the application  | yes: `changed file=src/main.ts`, one import line added (since `@leyyo/cli` 2.0.110; not before)                                                                                                                                                                                                                  | yes: `UPDATE src/app.module.ts`                            | nvl-t509, nvl-t510 |
| `GET /bikes` after the command | 500                                                                                                                                                                                                                                                                                                              | 200                                                        | nvl-t511, nvl-t510 |
| The handlers                   | reject with a developer error: 500, the log names the method                                                                                                                                                                                                                                                     | answer a text                                              | nvl-t511, nvl-t510 |
| Says who may call the routes   | a warning: `the routes of BikeController are closed in production until something says who may call them`, with the three ways and its flag `--public`; since `@leyyo/cli` 2.0.112 also a line in the controller, above the class: `// TODO(leyyo): say who may call these routes: @Public() or a security rule` | nothing                                                    | nvl-t509, nvl-t510 |

## What is checked, and what breaks quietly

| The place                                          | Leyyo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | NestJS                                                                                                                                                                                                                      | Test               |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| The first check of the new project                 | `npm run check` passes straight after `npm install`, whose `prepare` script ran `leyyo extract` (since `@leyyo/cli` 2.0.110; up to `@leyyo/create` 2.0.48 it failed once with `leyyo.cli.gen.open`)                                                                                                                                                                                                                                                                                                | no `check` script; `npm test`, `npm run lint` and `npm run build` pass                                                                                                                                                      | nvl-t507, nvl-t515 |
| The check right after the generator                | passes, while `npm run dev` runs and with no watcher: since `@leyyo/cli` 2.0.111 the command writes the type records itself, and `leyyo extract` after it has nothing to write (up to 2.0.110 it **failed** with no watcher: `leyyo.cli.gen.open`, `1 generated files are out of date`, until `npx leyyo extract`)                                                                                                                                                                                 | tests and build pass; lint warns and Prettier would change a file (the row of the project's own tools)                                                                                                                      | nvl-t509, nvl-t515 |
| The generated resource is registered nowhere       | not from the generator any more: it imports the controller in `src/main.ts`. A project without an entry gets a note instead (`../crud`, nvl-t342)                                                                                                                                                                                                                                                                                                                                                  | only with `--skip-import`: build and tests pass, `GET /wheels` is a 404; the default registers it                                                                                                                           | nvl-t509, nvl-t518 |
| A generated handler is not written                 | the state right after the generator: 500 `leyyo.core.InternalError`; the log: `veloshop.bike.not-implemented`, `BikeController.list is not written yet`; the generated tests still pass                                                                                                                                                                                                                                                                                                            | cannot happen: every handler answers its placeholder text with 200 or 201                                                                                                                                                   | nvl-t511, nvl-t510 |
| Who may call the new routes                        | the built application answers 500 on a route that says nothing, and warns at the start: `GET /bikes of BikeController.list has neither security nor @Public`; `npm run dev` only warns, and the generator says so when it writes the controller, in its output and, since `@leyyo/cli` 2.0.112, in the TODO line above the class. `@Public()` and its import (2 lines by hand, as before) open it; the TODO line stays in the file until it is deleted by hand, and `npm run check` passes with it | nothing is said and nothing is asked: `POST /bikes` and `DELETE /bikes/1` answer 201 and 200 to everyone, no line in the log                                                                                                | nvl-t513, nvl-t514 |
| The generated code against the project's own tools | `npm run check` passes with all of it: generated files, `tsc`, ESLint, Prettier, 4 test files                                                                                                                                                                                                                                                                                                                                                                                                      | 3 test files and the build pass; lint exits 0 with 2 warnings (`no-unused-vars` in `bikes.service.ts`); `prettier --check` would change `bikes.controller.ts`, and the project's `format` script writes instead of checking | nvl-t515           |
| `PORT=abc`                                         | the start fails: `leyyo.core.ConfigLoadError`, `PORT: must be a value of leyyo.core.Integer`                                                                                                                                                                                                                                                                                                                                                                                                       | `Nest application successfully started`: it listens on a socket file named `abc` in the project folder, on no port                                                                                                          | nvl-t516, nvl-t517 |

## The wall clock (indicative)

The item asks for minutes. On both sides the machine's part is seconds; the rest is typing. The
times below are three runs of the suite on 2026-12-04 with `@leyyo/create` 2.0.52, on a busy
machine with a warm npm cache, never asserted
(nvl-t519 only checks that each was recorded). They say that neither side makes a developer
wait, not which is faster.

| Step                                             | Leyyo, 3 runs                                           | NestJS, 3 runs                          |
| ------------------------------------------------ | ------------------------------------------------------- | --------------------------------------- |
| The scaffolder                                   | 2.9, 1.4, 1.4 s                                         | 6.9, 3.9, 3.6 s (with the install)      |
| `npm install`                                    | 6.0, 4.5, 4.4 s (with the `leyyo extract` of `prepare`) | in the row above                        |
| The watch command until the first 200            | 0.8, 0.8, 0.8 s                                         | 1.4, 1.4, 1.5 s                         |
| The generator                                    | 1.4, 1.2, 1.2 s                                         | 1.4, 1.3, 1.3 s (it installs a package) |
| The end of the generator until the route answers | 0.3, 0.3, 0.3 s (the 500 of the stub)                   | 0.5, 0.2, 0.2 s (the 200)               |
| A saved file until the route answers 200         | 0.9, 1.1, 0.9 s                                         | nothing to save                         |
| **All commands and waits, to `GET /bikes` 200**  | 12.4, 9.3, 9.0 s                                        | 10.1, 6.7, 6.5 s                        |

With `@leyyo/create` 2.0.51 the Leyyo generator took 0.8 s and the route answered 0.8 s after
it; with 2.0.52 it is 1.2 to 1.4 s and 0.3 s, about the same 1.6 s together.

The Leyyo sum has two restarts in it (the generator's files, then the body) and no time for
writing the two lines; the NestJS sum has no hand-written line to wait for.

## Where NestJS is ahead or equal

- **The first own endpoint: NestJS is ahead.** `nest generate resource bikes` registers the
  module itself and `GET /bikes` answers 200 with nothing written by hand (nvl-t510). The Leyyo
  generator registers its controller too since `@leyyo/cli` 2.0.110 (nvl-t509; before, the route
  was a 404 that nothing reported), but its `GET /bikes` answers 500 until the body of `list` is
  written (nvl-t511): two lines by hand in one file, and one more restart (nvl-t512). The built
  application then takes two more lines, `@Public()` and its import, before it answers anything
  but 500 on that route (nvl-t513), where the NestJS routes answer everyone with nothing written
  (nvl-t514). Since `@leyyo/cli` 2.0.112 a TODO line in the generated controller marks that
  place; the steps and the four lines are the same as before it.
- **The first check of a new project: equal** since `@leyyo/cli` 2.0.110. Every script of both
  projects passes straight after the install; before, the Leyyo project's `npm run check` failed
  once, until the generated type records existed (nvl-t507).
- **The check right after the generator, no watcher running: equal** since `@leyyo/cli` 2.0.111.
  The NestJS project's tests and build pass after `nest generate resource`, and the Leyyo
  project's `npm run check` passes after `leyyo generate resource`, which writes the type records
  itself (nvl-t509); up to 2.0.110 it failed with `leyyo.cli.gen.open` unless `npm run dev` was
  running or `leyyo extract` ran. NestJS's own lint and Prettier rows are in the table above
  (nvl-t515).
- **Fewer steps to the first 200: equal.** Both scaffolders install the packages themselves: `nest
new` always did, `npm create @leyyo` since 2.0.122 (`@leyyo/cli` 2.0.180, nvl-1038; up to 2.0.121
  `npm install` was a step of its own, so NestJS was one step ahead), with `--no-install` to leave
  it out (nvl-t503, nvl-t504). NestJS asks one prompt, and needs its CLI installed or `npx`.
- **The size on disk: equal.** 173 MB and 170 MB on 2026-12-04, 205 MB and 178 MB on 2026-12-26;
  NestJS installs 387 packages, Leyyo 249 (403 and 315 on 2026-12-26) (nvl-t506).
- **A resource registered nowhere: equal.** Both generators register what they write (nvl-t509,
  nvl-t510). On NestJS `--skip-import` leaves a route that is a 404 while build and tests pass
  (nvl-t518); up to `@leyyo/cli` 2.0.109 that was the default of the Leyyo generator.
- **Waiting: equal.** Both are at the first 200 of their own endpoint in about ten seconds of
  machine time (9.0 to 12.4 s on Leyyo, 6.5 to 10.1 s on NestJS in the three runs).

## Where Leyyo is ahead

- **The code of the new project, slightly.** 36 lines in 5 files against 45 in 4 (1.25x; 35
  without the generated 1-line `src/leyyo/gen/lazy.ts`), both what the scaffolder writes; NestJS
  writes three times the test code, with an e2e test over HTTP (nvl-t505). Called equal up to
  2026-12-27, before the margin rule of the scoreboard was applied to it.

## Left as it is, on purpose

Two of the steps on the Leyyo side stay, decided on 2026-12-26 (nvl-1038, by the session that
works the nvl items):

- **The generated handlers answer 500 until they are written** (nvl-t511, nvl-t512). A generated
  `list` that answered 200 with an empty or invented list would look done and ship; the stub
  rejects with a developer error that names the method, in the log and, in `development`, in the
  `chain` of the answer. NestJS's generated route answers 200 with `This action returns all
bikes`, a text no client can use.
- **A built route that says nothing of who may call it is closed** (nvl-t513). `@Public()` is the
  one line that opens it, and the TODO line of the generator stands where it goes. NestJS serves
  the five generated routes to everyone and says nothing (nvl-t514). Opening them by default would
  make every forgotten route public in production.

## Not measured

- `npm create leyyo` as typed: see above, with the reason (nvl-t502). The published
  `create-leyyo` 4.1.53 was not run.
- A cold npm cache, a slow network and the download sizes: every run had a warm cache.
- `nest new` at a terminal with its prompts, and `npm i -g @nestjs/cli`: the suite passes the
  flags and uses `npx`. The prompt counts are from the documentation and the command's own
  message (`Not prompting, so using the defaults: --type rest, --crud`), not from a terminal.
- The time a developer needs to read the log of the 500 and write the body: the suite writes it
  immediately.
- `leyyo generate resource Bike --public`, which the generator's warning names.
- `git init`, the wired `@nestjs/observe` and the scripts are from the scaffolds run by hand on
  2026-12-03, not asserted by the suite.
- `leyyo new` of a globally installed `@leyyo/cli-runner`, `--mono`, and the other package
  managers of `nest new`.
