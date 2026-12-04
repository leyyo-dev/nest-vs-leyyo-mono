# Save to running: the watch loop

What happens between a saved file and the first answer with the new behaviour, on NestJS 12 and
on Leyyo (nvl-52): the watch command of each side as its scaffolder writes it (`npm run dev` of
`npm create @leyyo`, which is `leyyo gen --watch --run` on tsx; `npm run start:dev` of `nest new`,
which is `nest start --watch` on tsc) and the SWC builder the NestJS documentation names, without
and with its type check. Under each, the same kinds of edits are saved: a handler body, a DTO
field, a new route, a new file, a type error, a syntax error. The topic has two parts:

- the suite asserts what each loop serves, what it refuses and what it lets through, with no
  clock in it;
- `commands/measure.cjs` times the loops, one at a time, on a quiet machine.

```sh
NVL_WATCH_LOOP=1 npm test -w @leyyo/nest-vs-leyyo-watch-loop
node workspaces/watch-loop/commands/measure.cjs
```

Both scaffold the two projects in a folder `nvl-watch-loop-*` of the system's temporary folder
(about 350 MB at its peak, removed at the end, also after a failure) and need the npm registry and
the registry of the `@leyyo` scope; the suite takes about two and a half minutes and
every test is skipped without `NVL_WATCH_LOOP=1`. Neither needs a container.

Tested (2026-12-04): Node.js 24.22.1, npm 11.19.1; `@leyyo/create` 2.0.52, which installed
`@leyyo/core` 2.0.167, `@leyyo/server` 2.0.77 on `@leyyo/server-node` 2.0.22, `@leyyo/common-http`
2.0.67, `@leyyo/security` 2.0.33, `@leyyo/cli` 2.0.115 with `@leyyo/cli-runner` 2.0.76, tsx
4.23.15 on esbuild 0.28.2, TypeScript 6.0.3; `@nestjs/cli` 12.0.15 with `@nestjs/schematics`
12.0.17, which installed `@nestjs/core`, `@nestjs/common` and `@nestjs/platform-express` 12.6.3,
TypeScript 6.0.3; for the SWC rows `@swc/core` 1.16.22 and `@swc/cli` 0.8.2. The two scaffolders
are pinned in the suite and in the command; the packages they install are the newest their ranges
allow.

## The shape of the topic

One workspace, `suite`: as in `../first-endpoint`, the two applications are written by the
scaffolders at every run and deleted after it. Each project gets the resource of its own generator
(`leyyo generate resource Bike --no-remote`, `nest generate resource bikes`) and a few lines by
hand so that `GET /bikes` answers one bike on both sides. Every edit starts from that state and is
taken back after it. What is saved is data, `edits.json`: per side and per scenario the lines
replaced or the file created, read by the suite and by the command alike, so both save exactly
the same text.

| Row              | The command                                                              | What it is                                                                                           |
| ---------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `leyyo`          | `npm run dev`: `leyyo gen --watch --run "node --import tsx src/main.ts"` | the scaffold of `@leyyo/create`                                                                      |
| `nest`           | `npm run start:dev`: `nest start --watch` (the tsc builder)              | the scaffold of `nest new`, the documented default                                                   |
| `nest-swc`       | `nest start --watch -b swc`, after `npm i -D @swc/cli @swc/core`         | the faster builder the NestJS documentation names                                                    |
| `nest-swc-check` | `nest start --watch -b swc --type-check`                                 | the same with the type check the documentation adds to it                                            |
| `leyyo-tsx`      | `DEPLOY_ENV=development node --watch --import tsx src/main.ts`           | only in the command: the Leyyo project without `leyyo gen` in the loop, to show what that step costs |

Where the topic stops: the one-off build and type check (`leyyo gen` + `tsc` against
`nest build`) are `../build-cost` (nvl-67); the way from an empty folder to the first endpoint is
`../first-endpoint` (nvl-51); what an editor shows while typing is `../ide`.

## What each loop does with a save

Every cell is asserted by the suite on the real watch command. "Served" means a request got the
new behaviour with nothing else typed.

| The save                                       | Leyyo `npm run dev`                                                                                                                  | NestJS `npm run start:dev`                                                                 | NestJS, SWC                          | NestJS, SWC with `--type-check`              | Test               |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ | ------------------------------------ | -------------------------------------------- | ------------------ |
| A handler body                                 | served                                                                                                                               | served                                                                                     | served                               | served                                       | nvl-t888           |
| A field added to the DTO and returned          | served                                                                                                                               | served                                                                                     | served                               | served                                       | nvl-t889           |
| A new route in the controller                  | served; the watcher first writes `src/assets/leyyo/types.json` again                                                                 | served                                                                                     | served                               | served                                       | nvl-t890           |
| A new file with a controller, registered       | served                                                                                                                               | served                                                                                     | served                               | served                                       | nvl-t891           |
| The new file, registered nowhere               | restarts, 404; no line names the file                                                                                                | restarts, 404; no line names the file                                                      | the same                             | the same, `Found 0 issues`                   | nvl-t892           |
| A type error (`const gears: number = 'three'`) | **served; nothing is said**                                                                                                          | **refused**: `error TS2322` printed, no restart, the application of before keeps answering | served; nothing is said              | served, and `error TS2322` printed beside it | nvl-t893 to t895   |
| A field returned that the DTO does not declare | TypeScript accepts it; the answer leaves the field out and the log warns `undeclared output fields were dropped`, `keys: ["colour"]` | **refused**: `error TS2353`, the application of before keeps answering                     | the field is served; nothing is said | the field is served, `error TS2353` printed  | nvl-t896, nvl-t897 |
| A syntax error                                 | **the application is down**: nothing answers on the port until the next save; the error names file, line and column                  | the error is printed, the application of before keeps answering                            | the same                             | the same                                     | nvl-t898, nvl-t899 |
| How the application is replaced                | a new process; the running one gets SIGTERM and its shutdown runs                                                                    | a new process                                                                              | a new process                        | a new process                                | nvl-t902           |

The messages, as printed:

- NestJS, the default loop, a type error (nvl-t894):
  `src/bikes/bikes.service.ts:13:11 - error TS2322: Type 'string' is not assignable to type 'number'.`
  then `Found 1 error. Watching for file changes.` and no `Nest application successfully started`.
- NestJS, the field the class does not declare (nvl-t897):
  `error TS2353: Object literal may only specify known properties, and 'colour' does not exist in type 'Bike'.`
- Leyyo, the same field (nvl-t896), a warning of the running application:
  `"message":"undeclared output fields were dropped","fields":{"key":"leyyo.core.dto.output.dropped","type":"veloshop.BikeDto","keys":["colour"],"fix":"Declare the fields in the DTO of the answer, or leave them out of what the handler returns."}`.
  `tsc --noEmit` passes on that code: `HttpList.of([...])` takes the object as it is.
- Leyyo, a syntax error (nvl-t898):
  `src/bike.controller.ts:15:72: ERROR: Expected "}" but found "]"`, then
  `WARN leyyo.cli.Gen the command ended; it starts again on the next change run="node --env-file-if-exists=.env --import tsx src/main.ts" code=1`.
- NestJS, a syntax error (nvl-t899): `error TS1005: ',' expected.` on tsc, `x Expected ',', got ']'`
  with the lines around it on SWC.

### The type error outside the loop

| What catches it                        | Leyyo                                                                                                   | NestJS                                                                                 | Test               |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------ |
| The watch loop of the scaffold         | no                                                                                                      | yes                                                                                    | nvl-t893, nvl-t894 |
| A command of the scaffold, run by hand | `npm run check` (its `tsc --noEmit`): `src/bike.controller.ts(15,11): error TS2322: …`, exit code not 0 | `npm run build` (`nest build`): `error TS2322`, exit code not 0                        | nvl-t893, nvl-t895 |
| With the SWC builder                   | not applicable                                                                                          | `nest build -b swc` exits 0 with the error in the code; only `--type-check` reports it | nvl-t895           |

## `leyyo gen` in the loop

The Leyyo loop has a step the NestJS loop has no counterpart of: before every restart the watcher
runs the generator, which keeps `src/assets/leyyo/types.json` (the return types of the handlers
that state no `@Output`, the `@Infer` classes) and the `*.gen.ts` files current. NestJS reads the
types it needs from the metadata the compiler emits, so there is no file to keep current and
nothing to forget.

| What                                                                                          | Observed                                                                                                                                                                                                                                                                                                                               | Test     |
| --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| A save that needs no new record (a body, a DTO field)                                         | `INFO leyyo.cli.Gen up to date workspace=. problems=0`, then the restart                                                                                                                                                                                                                                                               | nvl-t890 |
| A save that needs one (a new route)                                                           | `INFO leyyo.cli.Gen written workspace=. problems=0`; `types.json` holds `veloshop.BikeController.count`, then the restart                                                                                                                                                                                                              | nvl-t890 |
| After the loop ran every edit and took it back                                                | `leyyo gen --check` passes: the watcher left nothing out of date                                                                                                                                                                                                                                                                       | nvl-t900 |
| The new route saved with no watcher running                                                   | `leyyo gen --check` (the first step of `npm run check`) fails: `out of date workspace=. file=src/assets/leyyo/types.json`, `leyyo.cli.gen.open`, `1 generated files are out of date, 0 types cannot be written`; `leyyo gen` writes it                                                                                                 | nvl-t900 |
| That state served anyway (`DEPLOY_ENV=development node --import tsx src/main.ts`, no watcher) | `GET /bikes/stats/count` answers 500 `leyyo.core.InternalError`; the log: `leyyo.core.handler.untyped-output`, `veloshop.BikeController.count returned a value, but its output is unknown; nothing would whitelist it`, with the fix `Run leyyo gen so types.json records the return type …, or add @Output(SomeDto), or @RawOutput()` | nvl-t901 |

Two more things the watcher does, read from `@leyyo/cli` 2.0.115 and seen in the runs, not
asserted: it waits a quarter of a second after the last change before it writes and restarts
(the comment of `watchTypes`), and it gives the command it runs `DEPLOY_ENV=development` when
neither the shell nor `.env` states an environment. `node --import tsx src/main.ts` started by
hand without that variable answers 500 on every route that is not `@Public`
(`leyyo.http.unsecured-route`, "a closed route was called"), which is why the hand-started rows
here set it.

So the step is not silent when it is skipped: the check fails by name and the route answers a 500
that says what to run. Its price is the time it adds to every save, which the command measures
(the rows `leyyo` and `leyyo-tsx`), and one more generated file in every commit that adds a
handler.

## What a developer writes for each edit

Lines of code without blanks and comments, from `edits.json` (asserted in nvl-t888 to nvl-t891).

| The edit                           | Leyyo                                                            | NestJS                                                     |
| ---------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------- |
| A handler body                     | 1 file, 1 line changed                                           | 1 file, 1 line changed                                     |
| A field added to the DTO, returned | 2 files, 3 lines (`@Field(...)` and the property; the value)     | 2 files, 2 lines (the property; the value)                 |
| A new route                        | 1 file, 7 lines (2 imports, `@Get`, `@Public`, the method)       | 1 file, 4 lines (`@Get`, the method)                       |
| A new file with a controller       | 2 files, 15 lines (14 the controller, 1 the import in `main.ts`) | 2 files, 10 lines (8 the controller, 2 in `app.module.ts`) |

The Leyyo route carries `@Public()` and its import because a route that says nothing of who may
call it is closed in the built application (`../first-endpoint`, nvl-t513); the NestJS route
answers everyone with nothing written (nvl-t514 there).

## The times

The suite asserts none. `commands/measure.cjs` measures, with one watch command running at a time:

- **the start**: each watch command started three times, from the command to the first 200;
- **the saves**: under the last start, the five timed edits saved in turn for ten rounds after
  one round of warm-up; from the moment before the files are written to the first answer with the
  new behaviour, asked every 20 ms on a new connection, and, where the loop has a type check, to
  its verdict line (`Found N errors. Watching for file changes.`, `TSC Found …`). Each edit is
  taken back and the loop waited for before the next;
- **one-off commands**: what a loop leaves to the developer, ten times each: `leyyo gen` with
  nothing to write, `leyyo gen --check`, `tsc --noEmit` on both sides;
- all of it **twice**: on the scaffold with its one resource, and after 30 more resources were
  added with the generator of each side, since a restart costs the modules it loads and a type
  check the files it reads.

```sh
node workspaces/watch-loop/commands/measure.cjs          # the real run, about 35 minutes
node workspaces/watch-loop/commands/measure.cjs --quick  # one round, 3 more resources; shows that it works
```

Flags: `--runs 10`, `--resources 30`. It writes `results/watch-loop-<date>.json` (Node.js
version, platform, CPU model, package versions, parameters, every single time; no host name, no
user name, no path) and prints the tables below. Nothing else should run on the machine beside
it: no other measurement, no test run, no build.

Both sides run as their watch command runs them: the development mode of each, with the logging
each has by default there (Leyyo JSON lines with its developer warnings, NestJS its start-up
log). The Leyyo project runs its TypeScript through tsx and is never written to `dist`; the NestJS
rows compile to `dist` and run `node dist/main`.

What the numbers do not say: the time a developer needs to notice the result; an editor's own
type check, which runs beside every loop on both sides; a project with a database connection or
other slow start-up work, which every row would pay at each restart, since no row swaps code in a
running process (nvl-t902); file watching on Linux or in a container.

### Results

RESULTS-PENDING

## Where NestJS is ahead or equal

- **A type error: NestJS is ahead as scaffolded.** `nest start --watch` type-checks every save,
  prints `error TS2322` and keeps the last good application answering (nvl-t894). `npm run dev`
  of the Leyyo scaffold runs the code through tsx, which checks no types: the wrong code is served
  and nothing is said (nvl-t893), until the editor, `npm run check` or the build says it. A Leyyo
  project has no watch command that type-checks; it would take a second terminal with
  `tsc --noEmit --watch`.
- **A field the DTO does not declare: NestJS is ahead at compile time, Leyyo at run time.** The
  default NestJS loop refuses the object with `error TS2353` (nvl-t897). TypeScript accepts the
  Leyyo code, and the application drops the field and warns by name (nvl-t896); on the SWC rows
  NestJS sends the undeclared field with no word.
- **A syntax error: NestJS is ahead.** All three NestJS rows print the error and keep the
  application of before answering (nvl-t899). The Leyyo loop has already stopped the application
  when tsx fails on the file: nothing answers on the port until the next save (nvl-t898).
- **No generated file to keep current: NestJS is ahead.** The Leyyo loop runs `leyyo gen` before
  every restart and a new handler changes a committed file; skipped, the check fails and the
  route is a 500, both by name (nvl-t900, nvl-t901). NestJS has no such step.
- **Lines per edit: NestJS writes fewer.** 4 lines against 7 for a route, 10 against 15 for a
  file, 2 against 3 for a DTO field; a body is 1 on both (nvl-t888 to nvl-t891).
- **The plain edits: equal.** A body, a DTO field, a route and a registered file are served by
  every row with nothing typed (nvl-t888 to nvl-t891).
- **A file registered nowhere: equal.** Every row restarts, answers 404 and names nothing
  (nvl-t892); `npm run check` of the Leyyo project and lint and build of the NestJS project pass
  with it (run by hand on 2026-12-04, not asserted).
- **The SWC builder is the same trade as the Leyyo loop.** Without `--type-check` it serves type
  errors silently like `npm run dev`; with it the code is still served and the error printed
  beside it (nvl-t895). Only the tsc loop of the NestJS scaffold refuses.
- **The times**: see the results; rows where NestJS is faster are rows like any other.

## Not measured

- The times themselves on this page until the command has run alone (`RESULTS-PENDING`).
- A project with real start-up work (a database, a broker), a monorepo, and more than the 31
  resources of the larger run.
- `nest start --watch` with webpack or rspack and their hot module replacement, which the NestJS
  documentation describes as a recipe; `tsc --noEmit --watch` beside `npm run dev`; `vitest`
  in watch mode on either side.
- A changed `.env`, `package.json` or asset; a deleted or renamed file as an edit of its own (the
  suite deletes the new file only to take the edit back).
- Linux, Windows and containers: file events differ there.
- What `npm run check`, lint and build say about a file registered nowhere is from a run by hand,
  not asserted.
