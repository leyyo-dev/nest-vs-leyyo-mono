# Save to running: the watch loop

What happens between a saved file and the first answer with the new behaviour, on NestJS 12 and
on Leyyo (nvl-52): the watch command of each side as its scaffolder writes it (`npm run dev` of
`npm create @leyyo`, which is `leyyo extract --watch --run` on tsx; `npm run start:dev` of `nest new`,
which is `nest start --watch` on tsc) and the SWC builder the NestJS documentation names, without
and with its type check. Under each, the same kinds of edits are saved: a handler body, a DTO
field, a new route, a new file, a type error, a syntax error. The topic has two parts:

- the suite asserts what each loop serves, what it refuses and what it lets through, with no
  clock in it;
- `commands/measure.cjs` times the loops, one at a time, on a quiet machine.

```sh
NVL_WATCH_LOOP=1 npm test -w @leyyo/vs-nest-watch-loop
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
allow. The times are from the run of 2026-12-06, which installed the same versions of the
packages it records except `@swc/core` 1.16.30 (see the results).

## The shape of the topic

One workspace, `suite`: as in `../first-endpoint`, the two applications are written by the
scaffolders at every run and deleted after it. Each project gets the resource of its own generator
(`leyyo generate resource Bike --no-remote`, `nest generate resource bikes`) and a few lines by
hand so that `GET /bikes` answers one bike on both sides. Every edit starts from that state and is
taken back after it. What is saved is data, `edits.json`: per side and per scenario the lines
replaced or the file created, read by the suite and by the command alike, so both save exactly
the same text.

| Row              | The command                                                                  | What it is                                                                                               |
| ---------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `leyyo`          | `npm run dev`: `leyyo extract --watch --run "node --import tsx src/main.ts"` | the scaffold of `@leyyo/create`                                                                          |
| `nest`           | `npm run start:dev`: `nest start --watch` (the tsc builder)                  | the scaffold of `nest new`, the documented default                                                       |
| `nest-swc`       | `nest start --watch -b swc`, after `npm i -D @swc/cli @swc/core`             | the faster builder the NestJS documentation names                                                        |
| `nest-swc-check` | `nest start --watch -b swc --type-check`                                     | the same with the type check the documentation adds to it                                                |
| `leyyo-tsx`      | `DEPLOY_ENV=development node --watch --import tsx src/main.ts`               | only in the command: the Leyyo project without `leyyo extract` in the loop, to show what that step costs |

Where the topic stops: the one-off build and type check (`leyyo extract` + `tsc` against
`nest build`) are `../build-cost` (nvl-67); the way from an empty folder to the first endpoint is
`../first-endpoint` (nvl-51); what an editor shows while typing is `../ide`.

## What each loop does with a save

Every cell is asserted by the suite on the real watch command. "Served" means a request got the
new behaviour with nothing else typed.

| The save                                       | Leyyo `npm run dev`                                                                                                                                                                                                   | NestJS `npm run start:dev`                                                                 | NestJS, SWC                          | NestJS, SWC with `--type-check`              | Test               |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------ | -------------------------------------------- | ------------------ |
| A handler body                                 | served                                                                                                                                                                                                                | served                                                                                     | served                               | served                                       | nvl-t888           |
| A field added to the DTO and returned          | served                                                                                                                                                                                                                | served                                                                                     | served                               | served                                       | nvl-t889           |
| A new route in the controller                  | served; the watcher first writes `src/assets/leyyo/types.json` again                                                                                                                                                  | served                                                                                     | served                               | served                                       | nvl-t890           |
| A new file with a controller, registered       | served                                                                                                                                                                                                                | served                                                                                     | served                               | served                                       | nvl-t891           |
| The new file, registered nowhere               | restarts, 404; no line names the file                                                                                                                                                                                 | restarts, 404; no line names the file                                                      | the same                             | the same, `Found 0 issues`                   | nvl-t892           |
| A type error (`const gears: number = 'three'`) | **served**, and since `@leyyo/cli` 2.0.177 a warning `type error, served as it is` names the file and `TS2322` beside it                                                                                              | **refused**: `error TS2322` printed, no restart, the application of before keeps answering | served; nothing is said              | served, and `error TS2322` printed beside it | nvl-t893 to t895   |
| A field returned that the DTO does not declare | TypeScript accepts it; the answer leaves the field out and the log warns `undeclared output fields were dropped`, `keys: ["colour"]`                                                                                  | **refused**: `error TS2353`, the application of before keeps answering                     | the field is served; nothing is said | the field is served, `error TS2353` printed  | nvl-t896, nvl-t897 |
| A syntax error                                 | since `@leyyo/cli` 2.0.177 the error is logged (`syntax error, the running command is kept`, file, line and column) and the application of before keeps answering; up to 2.0.176 nothing answered until the next save | the error is printed, the application of before keeps answering                            | the same                             | the same                                     | nvl-t898, nvl-t899 |
| How the application is replaced                | a new process; the running one gets SIGTERM and its shutdown runs                                                                                                                                                     | a new process                                                                              | a new process                        | a new process                                | nvl-t902           |

The messages, as printed:

- NestJS, the default loop, a type error (nvl-t894):
  `src/bikes/bikes.service.ts:13:11 - error TS2322: Type 'string' is not assignable to type 'number'.`
  then `Found 1 error. Watching for file changes.` and no `Nest application successfully started`.
- NestJS, the field the class does not declare (nvl-t897):
  `error TS2353: Object literal may only specify known properties, and 'colour' does not exist in type 'Bike'.`
- Leyyo, the same field (nvl-t896), a warning of the running application:
  `"message":"undeclared output fields were dropped","fields":{"key":"leyyo.core.dto.output.dropped","type":"veloshop.BikeDto","keys":["colour"],"fix":"Declare the fields in the DTO of the answer, or leave them out of what the handler returns."}`.
  `tsc --noEmit` passes on that code: `HttpList.of([...])` takes the object as it is.
- Leyyo, a type error (nvl-t893), since `@leyyo/cli` 2.0.177, beside the served code:
  `WARN leyyo.cli.Gen type error, served as it is workspace=. file="src/bike.controller.ts:15:11" ts=TS2322 message="Type 'string' is not assignable to type 'number'."`
  (up to 2.0.176 nothing).
- Leyyo, a syntax error (nvl-t898), since `@leyyo/cli` 2.0.177:
  `ERROR leyyo.cli.Gen syntax error, the running command is kept workspace=. file="src/bike.controller.ts:…" ts=TS…`
  with the parser's message, and no restart. Up to 2.0.176 tsx failed on the file
  (`src/bike.controller.ts:15:72: ERROR: Expected "}" but found "]"`) and the loop said
  `the command ended; it starts again on the next change`.
- NestJS, a syntax error (nvl-t899): `error TS1005: ',' expected.` on tsc, `x Expected ',', got ']'`
  with the lines around it on SWC.

### The type error outside the loop

| What catches it                        | Leyyo                                                                                                   | NestJS                                                                                 | Test               |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------ |
| The watch loop of the scaffold         | no                                                                                                      | yes                                                                                    | nvl-t893, nvl-t894 |
| A command of the scaffold, run by hand | `npm run check` (its `tsc --noEmit`): `src/bike.controller.ts(15,11): error TS2322: …`, exit code not 0 | `npm run build` (`nest build`): `error TS2322`, exit code not 0                        | nvl-t893, nvl-t895 |
| With the SWC builder                   | not applicable                                                                                          | `nest build -b swc` exits 0 with the error in the code; only `--type-check` reports it | nvl-t895           |

## `leyyo extract` in the loop

The Leyyo loop has a step the NestJS loop has no counterpart of: before every restart the watcher
runs the generator, which keeps `src/assets/leyyo/types.json` (the return types of the handlers
that state no `@Output`, the `@Infer` classes) and the `*.gen.ts` files current. NestJS reads the
types it needs from the metadata the compiler emits, so there is no file to keep current and
nothing to forget.

| What                                                                                          | Observed                                                                                                                                                                                                                                                                                                                                   | Test     |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| A save that needs no new record (a body, a DTO field)                                         | `INFO leyyo.cli.Gen up to date workspace=. problems=0`, then the restart                                                                                                                                                                                                                                                                   | nvl-t890 |
| A save that needs one (a new route)                                                           | `INFO leyyo.cli.Gen written workspace=. problems=0`; `types.json` holds `veloshop.BikeController.count`, then the restart                                                                                                                                                                                                                  | nvl-t890 |
| After the loop ran every edit and took it back                                                | `leyyo extract --check` passes: the watcher left nothing out of date                                                                                                                                                                                                                                                                       | nvl-t900 |
| The new route saved with no watcher running                                                   | `leyyo extract --check` (the first step of `npm run check`) fails: `out of date workspace=. file=src/assets/leyyo/types.json`, `leyyo.cli.gen.open`, `1 generated files are out of date, 0 types cannot be written`; `leyyo extract` writes it                                                                                             | nvl-t900 |
| That state served anyway (`DEPLOY_ENV=development node --import tsx src/main.ts`, no watcher) | `GET /bikes/stats/count` answers 500 `leyyo.core.InternalError`; the log: `leyyo.core.handler.untyped-output`, `veloshop.BikeController.count returned a value, but its output is unknown; nothing would whitelist it`, with the fix `Run leyyo extract so types.json records the return type …, or add @Output(SomeDto), or @RawOutput()` | nvl-t901 |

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
- **one-off commands**: what a loop leaves to the developer, ten times each: `leyyo extract` with
  nothing to write, `leyyo extract --check`, `tsc --noEmit` on both sides;
- all of it **twice**: on the scaffold with its one resource, and after 30 more resources were
  added with the generator of each side, since a restart costs the modules it loads and a type
  check the files it reads.

```sh
node workspaces/watch-loop/commands/measure.cjs          # the real run, about 2.5 hours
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

Measured 2026-12-06 on Apple M3 Max (16 cores), darwin arm64, Node.js v24.22.1; 10 saves per cell
after one of warm-up, 3 starts per row. Milliseconds: median (smallest to largest). The run
finished with a time in every cell it measures: "not run" are the two edits the row without the
generator step leaves out, "not served" is the type error the default NestJS loop refuses.

The packages of that run, as the command recorded them: `@leyyo/create` 2.0.52, which installed
`@leyyo/core` 2.0.167, `@leyyo/server` 2.0.77, `@leyyo/cli` 2.0.115 with `@leyyo/cli-runner`
2.0.76, tsx 4.23.15 on esbuild 0.28.2, TypeScript 6.0.3; `@nestjs/cli` 12.0.15, which installed
`@nestjs/core` and `@nestjs/platform-express` 12.6.3, TypeScript 6.0.3; for the SWC rows
`@swc/core` 1.16.30 and `@swc/cli` 0.8.2.

#### The scaffold with one resource (9 source files on Leyyo, 10 on NestJS)

From the save to the first answer with the new behaviour:

| Row                                                                                                                 | start of the command | a handler body   | a DTO field      | a new route      | a new file       | a type error     |
| ------------------------------------------------------------------------------------------------------------------- | -------------------- | ---------------- | ---------------- | ---------------- | ---------------- | ---------------- |
| Leyyo: `npm run dev` (`leyyo extract --watch --run "node --import tsx src/main.ts"`)                                | 1109 (1078 to 1156)  | 921 (892 to 961) | 938 (914 to 975) | 923 (906 to 945) | 920 (898 to 946) | 930 (910 to 945) |
| Leyyo without the generator step: `DEPLOY_ENV=development node --watch --import tsx src/main.ts` (not the scaffold) | 328 (325 to 346)     | 570 (544 to 585) | 562 (539 to 593) | not run          | not run          | 562 (541 to 571) |
| NestJS: `npm run start:dev` (`nest start --watch`, tsc)                                                             | 1191 (1145 to 1229)  | 537 (513 to 575) | 556 (545 to 576) | 555 (538 to 578) | 588 (568 to 614) | not served       |
| NestJS: `nest start --watch -b swc`                                                                                 | 777 (658 to 903)     | 574 (548 to 590) | 573 (544 to 618) | 577 (537 to 649) | 614 (600 to 646) | 574 (548 to 616) |
| NestJS: `nest start --watch -b swc --type-check`                                                                    | 700 (647 to 847)     | 556 (545 to 566) | 544 (533 to 589) | 550 (533 to 565) | 594 (552 to 605) | 565 (536 to 602) |

From the save to the verdict of the type check, in the rows whose loop has one:

| Row                                                     | a handler body   | a DTO field      | a new route      | a new file       | a type error     |
| ------------------------------------------------------- | ---------------- | ---------------- | ---------------- | ---------------- | ---------------- |
| NestJS: `npm run start:dev` (`nest start --watch`, tsc) | 316 (296 to 346) | 348 (337 to 367) | 347 (322 to 371) | 375 (363 to 399) | 300 (292 to 305) |
| NestJS: `nest start --watch -b swc --type-check`        | 306 (292 to 317) | 326 (305 to 338) | 325 (312 to 338) | 357 (348 to 377) | 298 (293 to 313) |

The commands a loop leaves to the developer, each run to its end:

| Side   | Command                           | ms               |
| ------ | --------------------------------- | ---------------- |
| Leyyo  | `leyyo extract`, nothing to write | 816 (798 to 867) |
| Leyyo  | `leyyo extract --check`           | 814 (793 to 855) |
| Leyyo  | `tsc --noEmit`                    | 583 (561 to 603) |
| NestJS | `tsc --noEmit`                    | 696 (690 to 710) |

#### With 30 more resources (99 source files on Leyyo, 190 on NestJS)

From the save to the first answer with the new behaviour:

| Row                                                                                                                 | start of the command | a handler body      | a DTO field         | a new route         | a new file          | a type error        |
| ------------------------------------------------------------------------------------------------------------------- | -------------------- | ------------------- | ------------------- | ------------------- | ------------------- | ------------------- |
| Leyyo: `npm run dev` (`leyyo extract --watch --run "node --import tsx src/main.ts"`)                                | 1376 (1355 to 1499)  | 1133 (1113 to 1155) | 1131 (1107 to 1167) | 1142 (1086 to 1187) | 1136 (1118 to 1190) | 1138 (1097 to 1192) |
| Leyyo without the generator step: `DEPLOY_ENV=development node --watch --import tsx src/main.ts` (not the scaffold) | 431 (411 to 442)     | 674 (649 to 694)    | 654 (644 to 682)    | not run             | not run             | 662 (640 to 679)    |
| NestJS: `npm run start:dev` (`nest start --watch`, tsc)                                                             | 1421 (1396 to 1547)  | 570 (546 to 620)    | 585 (576 to 602)    | 588 (567 to 606)    | 622 (609 to 646)    | not served          |
| NestJS: `nest start --watch -b swc`                                                                                 | 780 (764 to 931)     | 605 (590 to 651)    | 604 (578 to 649)    | 610 (585 to 626)    | 655 (618 to 685)    | 602 (580 to 619)    |
| NestJS: `nest start --watch -b swc --type-check`                                                                    | 785 (784 to 928)     | 579 (567 to 600)    | 573 (554 to 639)    | 580 (565 to 596)    | 614 (558 to 628)    | 585 (563 to 592)    |

From the save to the verdict of the type check, in the rows whose loop has one:

| Row                                                     | a handler body   | a DTO field      | a new route      | a new file       | a type error     |
| ------------------------------------------------------- | ---------------- | ---------------- | ---------------- | ---------------- | ---------------- |
| NestJS: `npm run start:dev` (`nest start --watch`, tsc) | 329 (317 to 358) | 362 (340 to 374) | 351 (328 to 372) | 386 (375 to 401) | 312 (294 to 333) |
| NestJS: `nest start --watch -b swc --type-check`        | 311 (292 to 327) | 336 (321 to 355) | 330 (316 to 349) | 375 (341 to 388) | 305 (284 to 326) |

The commands a loop leaves to the developer, each run to its end:

| Side   | Command                           | ms                |
| ------ | --------------------------------- | ----------------- |
| Leyyo  | `leyyo extract`, nothing to write | 975 (929 to 1027) |
| Leyyo  | `leyyo extract --check`           | 993 (982 to 1013) |
| Leyyo  | `tsc --noEmit`                    | 688 (672 to 704)  |
| NestJS | `tsc --noEmit`                    | 838 (821 to 861)  |

#### What the numbers say

The answer is asked for every 20 ms, so a difference of 20 to 40 ms between two cells is within
what the command can tell apart.

- **A handler body, a DTO field, a new route: NestJS is ahead on all three of its rows.** On the
  scaffold the default NestJS loop answers after 537 to 556 ms and the Leyyo loop after 921 to
  938 ms: 368 to 384 ms more for every save. With 30 more resources it is 570 to 588 ms against
  1131 to 1142 ms: about 550 ms more. The ranges do not touch. The two SWC rows are within 40 ms
  of the tsc row and their ranges overlap with it: equal among the NestJS rows.
- **A new file: NestJS is ahead.** 588 ms against 920 ms on the scaffold (332 ms), 622 ms against
  1136 ms with 30 more resources (514 ms).
- **A type error: the cells are not like with like.** The Leyyo loop serves the wrong code after
  930 ms (1138 ms on the larger project) and says nothing. The default NestJS loop never serves
  it and says so after 300 ms (312 ms). The SWC row serves it after 574 ms (602 ms) and says
  nothing; with `--type-check` it serves it after 565 ms (585 ms) and prints the error after
  298 ms (305 ms). The Leyyo loop has no verdict to time; `tsc --noEmit` by hand takes 583 ms
  (688 ms).
- **The type check of the NestJS loops ends before the restart does**: the verdict comes 298 to
  375 ms after the save on the scaffold and 305 to 386 ms on the larger project, 208 to 250 ms
  before the first answer with the new behaviour.
- **The start of the command: Leyyo and the default NestJS loop are equal; the SWC rows are
  ahead of both.** 1109 ms (1078 to 1156) against 1191 ms (1145 to 1229) on the scaffold, 1376 ms
  (1355 to 1499) against 1421 ms (1396 to 1547) on the larger project: the ranges overlap, from
  three starts each. The SWC rows start in 777 ms and 700 ms on the scaffold and in 780 ms and
  785 ms on the larger project, 330 to 410 ms and about 600 ms before the Leyyo command. Their
  ranges on the scaffold are wide for three starts (658 to 903, 647 to 847).
- **What `leyyo extract` costs in the loop.** The same Leyyo project without the generator step
  answers a saved body after 570 ms, a DTO field after 562 ms and the type error after 562 ms,
  where `npm run dev` takes 921, 938 and 930 ms: the step adds 351 to 376 ms to every save on the
  scaffold and 459 to 477 ms with 30 more resources (654 to 674 ms against 1131 to 1138 ms). At
  the start it adds 781 ms (328 against 1109) and 945 ms (431 against 1376). That difference
  holds the quarter of a second the watcher waits after the last change; the tables do not split
  it.
- **Without that step the Leyyo project on tsx is equal to the NestJS rows on the scaffold**
  (562 to 570 ms against 537 to 574 ms, the ranges overlap) **and behind them on the larger
  project**: 654 to 674 ms against 570 to 585 ms of the default NestJS loop, 70 to 105 ms more
  with ranges that do not touch, and 50 to 95 ms more than the SWC rows. So the generator step
  is nearly the whole difference to NestJS on the scaffold and 459 to 477 ms of the about 550 ms
  on the larger project. That row is not what the scaffold runs, and a new route saved under it
  answers 500 until `leyyo extract` has run (nvl-t901).
- **30 more resources** add about 210 ms to a save in the Leyyo loop (921 to 1133 ms for a body),
  about 100 ms without the generator step (570 to 674 ms), 33 ms in the default NestJS loop (537
  to 570 ms) and about 30 ms on the SWC rows. The projects are not the same size: 99 source files
  on Leyyo, 190 on NestJS. At the start they add 267 ms on Leyyo, 230 ms on the default NestJS
  loop, 3 ms and 85 ms on the SWC rows.
- **The one-off commands.** `leyyo extract` with nothing to write takes 816 ms and
  `leyyo extract --check` 814 ms as commands of their own (975 and 993 ms on the larger project),
  more than the step adds inside the running watcher. `tsc --noEmit` is faster on the Leyyo
  project: 583 ms against 696 ms, and 688 ms against 838 ms with 99 files against 190; the
  ranges do not touch. A Leyyo project runs `leyyo extract --check` before it, and the two medians
  together are 1397 ms and 1681 ms.
- **In absolute terms** every save on every row is answered within 1.2 seconds; the largest
  difference between the two scaffolds is 563 ms for one save (a body on the larger project).

### Measured again (2026-12-27)

`node workspaces/watch-loop/commands/measure.cjs` from 00:00 to 02:30 local time on 2026-12-28, at
a load average of 3.48 at the start, alone; `@leyyo/create` 2.0.128 (`@leyyo/cli` 2.0.186, core
2.0.319, server 2.0.168), `@nestjs/cli` 12.1.0 (`@nestjs/core` 12.7.6). The results file is
`results/watch-loop-2026-12-27.json`. The added file of the edits imports the namespace from
`./leyyo/namespace.ts`, where the scaffold keeps it now, and the command asks the loops on
`node:http`: on `fetch`, undici of Node.js 24.22 threw `setTypeOfService EINVAL` outside the
promise when an app closed the socket while it restarted, and ended the first try after 2 h 23 min.

| Save to the first answer (ms)  | Leyyo `npm run dev` | Leyyo without the generator | NestJS tsc | NestJS SWC |
| ------------------------------ | ------------------- | --------------------------- | ---------- | ---------- |
| one resource, a handler body   | 955 (917–987)       | 608 (594–627)               | 544        | 558        |
| one resource, a new route      | 1,113               | not run                     | 556        | 545        |
| 30 more resources, a handler   | 1,181 (1,136–1,234) | 694                         | 584        | 613        |
| 30 more resources, a new route | 1,355               | not run                     | 599        | 611        |

- **The loop is not faster on `@leyyo/cli` 2.0.186.** A save takes 955 ms against 544, where it
  took 920 to 938 against 537 to 588; the generator step is about 350 ms of it (955 against 608
  without it) and 490 ms with 30 more resources. The parsed files the watch keeps since 2.0.186
  (61 against 270 ms on the types sample, cli-t1078) do not show in this loop.
- **Without the generator step Leyyo is 10 to 20 % behind**, the restart of `node --watch` on tsx
  against NestJS's restart after tsc or SWC.
- The start of the command: 1,246 against 1,130 ms (tsc) and 702 (SWC); `leyyo extract` run by hand
  762 ms, `tsc --noEmit` 537 against 639.

## Where NestJS is ahead or equal

- **A type error: NestJS is ahead as scaffolded.** `nest start --watch` type-checks every save,
  prints `error TS2322` and keeps the last good application answering (nvl-t894). `npm run dev`
  of the Leyyo scaffold runs the code through tsx, which checks no types: the wrong code is
  served. Since `@leyyo/cli` 2.0.177 the loop type-checks beside it (an incremental TypeScript
  watch, `--no-type-check` to turn it off) and warns `type error, served as it is` with the file
  and `TS2322` (nvl-t893), as the SWC row with `--type-check` does; up to 2.0.176 nothing was said.
  Refusing the restart, as the default NestJS loop does, is not taken: it would wait for the
  check before every restart.
- **A field the DTO does not declare: NestJS is ahead at compile time, Leyyo at run time.** The
  default NestJS loop refuses the object with `error TS2353` (nvl-t897). TypeScript accepts the
  Leyyo code, and the application drops the field and warns by name (nvl-t896); on the SWC rows
  NestJS sends the undeclared field with no word.
- **A syntax error: equal since `@leyyo/cli` 2.0.177.** All three NestJS rows print the error and
  keep the application of before answering (nvl-t899). The Leyyo loop now parses the saved files
  before it restarts: it logs `syntax error, the running command is kept` with the file, line and
  column, restarts nothing, and the application of before answers (nvl-t898). Up to 2.0.176 it
  had stopped the application when tsx failed on the file, and nothing answered until the next
  save.
- **No generated file to keep current: NestJS is ahead.** The Leyyo loop runs `leyyo extract` before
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
- **A save to the first answer: NestJS is ahead on every edit that is served.** 537 to 588 ms on
  the default loop against 920 to 938 ms on the scaffold with one resource, 570 to 622 ms against
  1131 to 1142 ms with 30 more: 330 to 385 ms and 514 to 563 ms more on Leyyo for every save. The
  SWC rows are within 40 ms of the default NestJS loop.
- **`leyyo extract` in the loop is most of that.** It adds 351 to 376 ms to a save on the scaffold
  and 459 to 477 ms on the larger project, and 781 and 945 ms to the start of the command. With
  the step taken out the Leyyo project is equal to the NestJS rows on the scaffold and 70 to
  105 ms behind the default NestJS loop on the larger project.
- **The verdict on a type error: NestJS has one, 300 ms after the save** (312 ms on the larger
  project), on the default loop and on SWC with `--type-check`. The Leyyo loop has none;
  `tsc --noEmit` by hand takes 583 ms (688 ms).
- **The start of the command: equal as scaffolded, the SWC rows ahead.** 1109 ms on Leyyo
  against 1191 ms on the default NestJS loop, 1376 ms against 1421 ms on the larger project, with
  ranges that overlap; `nest start --watch -b swc` starts in 777 ms and 780 ms.

## Not measured

- What part of the time `leyyo extract` adds to a save is the watcher's wait of a quarter of a second
  and what part is the generator: the command times the two together.
- More than three starts per row: the ranges of the SWC starts on the scaffold are wide.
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
