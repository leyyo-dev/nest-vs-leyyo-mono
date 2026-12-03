# Zero to the first endpoint

From an empty folder to an own endpoint that answers 200, on NestJS 12 and on Leyyo (nvl-51):
`nest new` next to `npm create @leyyo`, what each writes and installs, the first 200 of the new
project, then `GET /bikes` added by the generator of each side (`nest generate resource`,
`leyyo generate resource`) and asked until it answers 200. The suite runs every command of the
tables in a temporary folder outside the repository, as real processes with the environment of a
terminal; nothing of what the scaffolders write is kept here.

```sh
NVL_FIRST_ENDPOINT=1 npm test -w @leyyo/nest-vs-leyyo-first-endpoint
```

It needs the npm registry and the registry of the `@leyyo` scope, and takes about a minute, so
every test is skipped without `NVL_FIRST_ENDPOINT=1`. It needs no container.

Tested (2026-12-03): Node.js 26.12.1, npm 11.20.0; `@nestjs/cli` 12.0.15 with
`@nestjs/schematics` 12.0.17, which installed `@nestjs/core`, `@nestjs/common` and
`@nestjs/platform-express` 12.6.3, `@nestjs/observe` 0.3.30, `@nestjs/mau` 0.2.9,
`@nestjs/mapped-types` 12.0.1, TypeScript 6.0.3, Vitest 4.1.12, oxlint 1.96.0; `@leyyo/create`
2.0.48 with `@leyyo/cli` 2.0.108 and `@leyyo/cli-runner` 2.0.75, which installed `@leyyo/core`
2.0.161, `@leyyo/server` 2.0.70 on `@leyyo/server-node` 2.0.22, `@leyyo/common-http` 2.0.65,
`@leyyo/security` 2.0.32, `@leyyo/build` 2.0.57, `@leyyo/test` 2.0.36, TypeScript 6.0.3, Vitest
5.1.2. The two scaffolders are pinned to these releases in the suite; the packages they install
are the newest their ranges allow, one patch above the rest of this repository for
`@leyyo/core`, `@leyyo/server` and `@leyyo/security`.

## The shape of the topic

One workspace, `suite`: this topic has no hand-written application, the two applications are
written by the scaffolders at every run and deleted after it. What a developer writes by hand on
the way (five lines on the Leyyo side, none on the NestJS side) is in the suite as the edits it
applies (`suite/test/leyyo-journey.ts`).

The NestJS side is the documented one: the Nest CLI and its own schematics. The documentation
points to no community scaffolder for a new project, so there is no community row; the community
CRUD packages are measured in `../rules` and what the two resource generators write is compared
field by field in `../crud` (nvl-t342), which this topic does not repeat.

## `npm create leyyo` itself

The todo item names `npm create leyyo`. It cannot be run for Leyyo 2.x today (nvl-t502):

- On the default registry the name `create-leyyo` is version 4.1.53, the scaffolder of the
  earlier generation: it has no dependency on `@leyyo/create`. The suite reads that from the
  registry and does not run it.
- The 2.x `create-leyyo` (2.0.44, which runs `@leyyo/create` 2.0.48) is only on the registry of
  the `@leyyo` scope. `npm create leyyo velo-shop --registry <that registry>` stops with `E403`:
  `user … is not allowed to access package figlet`. That registry serves the `@leyyo` packages
  and `create-leyyo` only, and the scaffolder depends on packages of the public registry.

`npm create @leyyo velo-shop`, which the README of `create-leyyo` calls the same command, takes
`@leyyo/create` from the scope's registry and everything else from npm, and is what every row
below ran. When `create-leyyo` 2.x is on npm the two are one command.

## The steps to the first 200

What a developer types, in order. A prompt is a question the command asks at a terminal; the
suite answers each with a flag.

| Step                 | Leyyo                                                                   | NestJS                                                                        |
| -------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| The tool             | nothing to install                                                      | `npm i -g @nestjs/cli` (the suite: `npx @nestjs/cli@12.0.15`)                 |
| The project          | `npm create @leyyo velo-shop`                                           | `nest new velo-shop`, 1 prompt (the package manager)                          |
|                      | `cd velo-shop`                                                          | `cd velo-shop`                                                                |
| The packages         | `npm install`                                                           | done by `nest new`                                                            |
| The application      | `npm run dev`                                                           | `npm run start:dev` (`nest new` prints `npm run start`, which does not watch) |
| **The first 200**    | `GET /hello`: `"Hello from Leyyo!"` (nvl-t508)                          | `GET /`: `Hello World!` (nvl-t508)                                            |
| The endpoint         | `npx leyyo generate resource Bike --no-remote`                          | `nest generate resource bikes`, 2 prompts (the transport, CRUD entry points)  |
| `GET /bikes` now     | **404** `No route for GET /bikes` (nvl-t509)                            | **200** `This action returns all bikes` (nvl-t510)                            |
| By hand, 1           | `import './bike.controller.ts';` in `src/main.ts`                       | nothing                                                                       |
| `GET /bikes` now     | 500; the log: `BikeController.list is not written yet` (nvl-t511)       |                                                                               |
| By hand, 2           | the body of `list` and its import, 2 lines                              | nothing                                                                       |
| **`GET /bikes` 200** | `{"items":[{"id":"b-1","name":"Roadster"}],"pagination":{}}` (nvl-t512) | `This action returns all bikes` (nvl-t510)                                    |
| Commands typed       | 5                                                                       | 5 (4 with `npx`), and 3 prompts                                               |
| Lines by hand        | 3 added in 2 files, 4 of the stub removed (nvl-t512)                    | 0 (nvl-t510)                                                                  |

`leyyo generate resource Bike` without `--no-remote` also writes a client of the contract and
asks for `@leyyo/http` (`add the dependency @leyyo/http: npm i @leyyo/http`); a service that only
serves the endpoint does not need it.

The two 200s are not the same thing. The NestJS one is a line of text from a generated service
whose DTO and entity are empty classes; the Leyyo one is the list envelope of a typed contract
(`BikeDto` with `id` and `name`, the paging query, the five routes declared with their inputs and
outputs), and its body had to be written. `../crud` measures what each still needs for
validation, the document and a client.

## What each scaffolder writes

| What                      | Leyyo                                                                            | NestJS                                                                                                       | Test               |
| ------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------ |
| Files of the new project  | 24                                                                               | 63, of them 44 agent skills (22 in `.agents/skills`, the same 22 in `.claude/skills`)                        | nvl-t503, nvl-t504 |
| Without agent files       | 21 (`AGENTS.md`, `CLAUDE.md`, `.cursor/rules/leyyo.mdc` apart)                   | 17 (`AGENTS.md`, `CLAUDE.md` and the skills apart)                                                           | nvl-t503, nvl-t504 |
| Application code          | 6 files, 46 lines (one is the generated `leyyo.lazy.gen.ts`, 1 line)             | 4 files, 45 lines                                                                                            | nvl-t505           |
| Tests                     | 1 file, 13 lines                                                                 | 2 files, 42 lines (a unit test and an e2e test on supertest)                                                 | nvl-t505           |
| Installs the packages     | no: `npm install` is the next step it prints                                     | yes                                                                                                          | nvl-t503, nvl-t504 |
| `git init`                | yes, with a commit hook folder (`.githooks`)                                     | yes                                                                                                          | by hand            |
| Next steps printed        | `cd velo-shop`, `npm install`, `npm run dev`, `curl http://localhost:3000/hello` | `cd velo-shop`, `npm run start`                                                                              | nvl-t503, nvl-t504 |
| Wired to a hosted service | nothing                                                                          | `@nestjs/observe` in `AppModule` with placeholder keys; it logs that no telemetry is sent until it is linked | by hand            |
| Scripts                   | `dev`, `build`, `start`, `test`, `lint`, `format` (a check), `check`, `fix`      | `start`, `start:dev`, `start:prod`, `build`, `deploy`, `test`, `test:e2e`, `lint`, `format` (it writes)      | by hand            |

Lines are code lines: no blank lines, no comments.

### The packages

| What                      | Leyyo  | NestJS                                                   | Test     |
| ------------------------- | ------ | -------------------------------------------------------- | -------- |
| `dependencies`            | 5      | 6                                                        | nvl-t506 |
| `devDependencies`         | 16     | 16                                                       | nvl-t506 |
| Packages installed (lock) | 249    | 387                                                      | nvl-t506 |
| `node_modules` (`du -sk`) | 173 MB | 170 MB                                                   | nvl-t506 |
| Added by the generator    | none   | `@nestjs/mapped-types` (`"*"`), installed by the command | nvl-t510 |

The counts of installed packages and the megabytes are those of three runs on 2026-12-03 (the
same in each); they move with every release of a dependency, so the suite asserts only that
NestJS installs more packages and that both folders are between 50 and 500 MB.

## The generators

| What                           | `leyyo generate resource Bike --no-remote`                   | `nest generate resource bikes --type rest --crud`          | Test               |
| ------------------------------ | ------------------------------------------------------------ | ---------------------------------------------------------- | ------------------ |
| Files                          | 6: contract, controller, DTO and a test of each              | 8: controller, service, module, 2 DTOs, entity and 2 specs | nvl-t509, nvl-t510 |
| Code                           | 3 files, 120 lines                                           | 6 files, 62 lines                                          | nvl-t509, nvl-t510 |
| Tests                          | 3 files, 27 lines                                            | 2 files, 30 lines                                          | nvl-t509, nvl-t510 |
| Registered in the application  | **no**: `src/main.ts` is as it was                           | yes: `UPDATE src/app.module.ts`                            | nvl-t509, nvl-t510 |
| `GET /bikes` after the command | 404                                                          | 200                                                        | nvl-t509, nvl-t510 |
| The handlers                   | reject with a developer error: 500, the log names the method | answer a text                                              | nvl-t511, nvl-t510 |

## What is checked, and what breaks quietly

| The place                                          | Leyyo                                                                                                                                                                                                                                     | NestJS                                                                                                                                                                                                                      | Test               |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| The first check of the new project                 | `npm run check` **fails** straight after `npm install`: `leyyo.cli.gen.open`, `1 generated files are out of date`, with the fix (`Run leyyo gen`); `npm test`, `npm run dev` or `npm run build` write the file and it passes from then on | no `check` script; `npm test`, `npm run lint` and `npm run build` pass                                                                                                                                                      | nvl-t507, nvl-t515 |
| The generated resource is registered nowhere       | quiet: `npm run check` passes and names no controller, the route is a 404; this is the state right after the generator                                                                                                                    | quiet too, but only with `--skip-import`: build and tests pass, `GET /wheels` is a 404; the default registers it                                                                                                            | nvl-t509, nvl-t518 |
| A generated handler is not written                 | 500 `leyyo.core.InternalError`; the log: `veloshop.bike.not-implemented`, `BikeController.list is not written yet`; the generated tests still pass                                                                                        | cannot happen: every handler answers its placeholder text with 200 or 201                                                                                                                                                   | nvl-t511, nvl-t510 |
| Who may call the new routes                        | the built application answers 500 on a route that says nothing, and warns at the start: `GET /bikes of BikeController.list has neither security nor @Public`; `npm run dev` only warns. `@Public()` and its import (2 lines) open it      | nothing is said and nothing is asked: `POST /bikes` and `DELETE /bikes/1` answer 201 and 200 to everyone, no line in the log                                                                                                | nvl-t513, nvl-t514 |
| The generated code against the project's own tools | `npm run check` passes with all of it: generated files, `tsc`, ESLint, Prettier, 4 test files                                                                                                                                             | 3 test files and the build pass; lint exits 0 with 2 warnings (`no-unused-vars` in `bikes.service.ts`); `prettier --check` would change `bikes.controller.ts`, and the project's `format` script writes instead of checking | nvl-t515           |
| `PORT=abc`                                         | the start fails: `leyyo.core.ConfigLoadError`, `PRJ_PORT: Expected leyyo.core.Integer at $.port, got string`                                                                                                                              | `Nest application successfully started`: it listens on a socket file named `abc` in the project folder, on no port                                                                                                          | nvl-t516, nvl-t517 |

## The wall clock (indicative)

The item asks for minutes. On both sides the machine's part is seconds; the rest is typing. The
times below are three runs of the suite on a busy machine with a warm npm cache, never asserted
(nvl-t519 only checks that each was recorded). They say that neither side makes a developer
wait, not which is faster.

| Step                                             | Leyyo, 3 runs     | NestJS, 3 runs                          |
| ------------------------------------------------ | ----------------- | --------------------------------------- |
| The scaffolder                                   | 1.6, 1.6, 1.7 s   | 8.3, 4.3, 4.4 s (with the install)      |
| `npm install`                                    | 4.7, 4.4, 6.7 s   | in the row above                        |
| The watch command until the first 200            | 0.8, 0.8, 0.8 s   | 1.5, 1.4, 1.4 s                         |
| The generator                                    | 0.9, 0.9, 0.9 s   | 1.4, 1.6, 1.3 s (it installs a package) |
| A saved file until the route answers differently | 1.1 s, twice      | 0.3, 0.0, 0.2 s after the command ended |
| **All commands and waits, to `GET /bikes` 200**  | 10.1, 9.9, 12.2 s | 11.6, 7.3, 7.2 s                        |

The Leyyo sum has two restarts in it (the import, then the body) and no time for writing the
three lines; the NestJS sum has no hand-written line to wait for.

## Where NestJS is ahead or equal

- **The first own endpoint: NestJS is ahead.** `nest generate resource bikes` registers the
  module itself and `GET /bikes` answers 200 with nothing written by hand (nvl-t510). The Leyyo
  generator leaves the entry as it was: the route is a 404 until `main.ts` imports the
  controller, and nothing says so (nvl-t509); then it is a 500 until the body is written
  (nvl-t511). Three lines by hand, two restarts.
- **The first check of a new project: NestJS is ahead.** Every script of the NestJS project
  passes straight after `nest new`. The Leyyo project's `npm run check` fails once, until the
  generated type records exist (nvl-t507); the message says how to fix it.
- **Fewer steps to the first 200: NestJS, by one.** `nest new` installs the packages; the Leyyo
  scaffolder leaves `npm install` as a step (nvl-t503, nvl-t504). NestJS asks one prompt, and
  needs its CLI installed or `npx`.
- **The size on disk: equal.** 173 MB and 170 MB; NestJS installs 387 packages, Leyyo 249
  (nvl-t506).
- **The code of the new project: equal.** 46 lines in 6 files against 45 in 4; NestJS writes
  three times the test code, with an e2e test over HTTP (nvl-t505).
- **A resource registered nowhere: equal when it happens.** Both answer 404 and both pass their
  checks (nvl-t509, nvl-t518); on NestJS it takes a flag to get there, on Leyyo it is the default.
- **Waiting: equal.** Both are at the first 200 of their own endpoint in about ten seconds of
  machine time.

## Not measured

- `npm create leyyo` as typed: see above, with the reason (nvl-t502). The published
  `create-leyyo` 4.1.53 was not run.
- A cold npm cache, a slow network and the download sizes: every run had a warm cache.
- `nest new` at a terminal with its prompts, and `npm i -g @nestjs/cli`: the suite passes the
  flags and uses `npx`. The prompt counts are from the documentation and the command's own
  message (`Not prompting, so using the defaults: --type rest, --crud`), not from a terminal.
- The time a developer needs to find the missing import: the suite writes it immediately.
- `git init`, the wired `@nestjs/observe` and the scripts are from the scaffolds run by hand on
  the same day, not asserted by the suite.
- `leyyo new` of a globally installed `@leyyo/cli-runner`, `--mono`, and the other package
  managers of `nest new`.
