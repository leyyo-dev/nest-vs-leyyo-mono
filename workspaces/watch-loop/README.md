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
the registry of the `@leyyo` scope; the suite takes about four and a half minutes and
every test is skipped without `NVL_WATCH_LOOP=1`. Neither needs a container.

Tested: the times on 2026-12-29 with Node.js 24.22.1; `@leyyo/create` 2.0.147, which installed
`@leyyo/core` 2.0.325, `@leyyo/server` 2.0.172, `@leyyo/cli` 2.0.205 with `@leyyo/cli-runner`
2.0.124, tsx 4.23.18 on esbuild 0.28.2, TypeScript 6.0.3; `@nestjs/cli` 12.1.0, which installed
`@nestjs/core` and `@nestjs/platform-express` 12.8.0, TypeScript 6.0.3; for the SWC rows
`@swc/core` 1.16.32 and `@swc/cli` 0.8.2. The suite on 2026-12-29 with the same scaffolders, and on
2026-12-04 with `@leyyo/create` 2.0.52 (`@leyyo/core` 2.0.167, `@leyyo/cli` 2.0.115), `@nestjs/cli`
12.0.15 and `@nestjs/core` 12.6.3; a
later version is named where a fact changed with it. The two scaffolders are pinned, in the
command (`commands/loop.cjs`) and in the suite, `@leyyo/create` at 2.0.147 in both; the packages they
install are the newest their ranges allow.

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

The Leyyo loop has a step the NestJS loop has no counterpart of: at every save the watcher runs the
generator, which keeps `src/assets/leyyo/types.json` (the return types of the handlers
that state no `@Output`, the `@Infer` classes) and the `*.gen.ts` files current. NestJS reads the
types it needs from the metadata the compiler emits, so there is no file to keep current and
nothing to forget.

Since `@leyyo/cli` 2.0.201 the order depends on the save. One that changed only the inside of methods
and functions (a handler body) restarts the application first and runs the generator after it; when
that writes a file after all, the application is restarted once more. Any other save (a field, a
route, a new file) still waits for the generator. The table below was asserted before that, with the
generator first at every save; the order itself has no test here.

| What                                                                                          | Observed                                                                                                                                                                                                                                                                                                                                   | Test     |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| A save that needs no new record (a body, a DTO field)                                         | `INFO leyyo.cli.Gen up to date workspace=. problems=0`, then the restart                                                                                                                                                                                                                                                                   | nvl-t890 |
| A save that needs one (a new route)                                                           | `INFO leyyo.cli.Gen written workspace=. problems=0`; `types.json` holds `veloshop.BikeController.count`, then the restart                                                                                                                                                                                                                  | nvl-t890 |
| After the loop ran every edit and took it back                                                | `leyyo extract --check` passes: the watcher left nothing out of date                                                                                                                                                                                                                                                                       | nvl-t900 |
| The new route saved with no watcher running                                                   | `leyyo extract --check` (the first step of `npm run check`) fails: `out of date workspace=. file=src/assets/leyyo/types.json`, `leyyo.cli.gen.open`, `1 generated files are out of date, 0 types cannot be written`; `leyyo extract` writes it                                                                                             | nvl-t900 |
| That state served anyway (`DEPLOY_ENV=development node --import tsx src/main.ts`, no watcher) | `GET /bikes/stats/count` answers 500 `leyyo.core.InternalError`; the log: `leyyo.core.handler.untyped-output`, `veloshop.BikeController.count returned a value, but its output is unknown; nothing would whitelist it`, with the fix `Run leyyo extract so types.json records the return type …, or add @Output(SomeDto), or @RawOutput()` | nvl-t901 |

Two more things the watcher does, read from `@leyyo/cli` 2.0.115 and seen in the runs, not
asserted: it waits after the last change before it writes and restarts (100 ms since `@leyyo/cli`
2.0.205, 250 ms before), and it gives the command it runs `DEPLOY_ENV=development` when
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
- **the save after a rest**: a handler body saved six times more, each after 20 seconds without a
  change, since a developer does not save every second and macOS reports a change of a watched
  folder late after a rest;
- **one-off commands**: what a loop leaves to the developer, ten times each: `leyyo extract` with
  nothing to write, `leyyo extract --check`, `tsc --noEmit` on both sides;
- all of it **twice**: on the scaffold with its one resource, and after 30 more resources were
  added with the generator of each side, since a restart costs the modules it loads and a type
  check the files it reads.

```sh
node workspaces/watch-loop/commands/measure.cjs          # the real run, about 45 minutes
node workspaces/watch-loop/commands/measure.cjs --quick  # one round, 3 more resources; shows that it works
```

Flags: `--runs 10`, `--resources 30`. It writes `results/watch-loop-<date>.json` (Node.js
version, platform, CPU model, package versions, parameters, every single time; no host name, no
user name, no path) and prints the tables below. Nothing else should run on the machine beside
it: no other measurement, no test run, no build.

Both sides run as their watch command runs them: the development mode of each, with the logging
each has by default there (Leyyo its text lines with its developer warnings, NestJS its start-up
log). The Leyyo project runs its TypeScript through tsx and is never written to `dist`; the NestJS
rows compile to `dist` and run `node dist/main`.

What the numbers do not say: the time a developer needs to notice the result; an editor's own
type check, which runs beside every loop on both sides; a project with a database connection or
other slow start-up work, which every row would pay at each restart, since no row swaps code in a
running process (nvl-t902); file watching on Linux or in a container.

### Results

Measured 2026-12-29, 20:34 to 21:21 local time, on Apple M3 Max (16 cores), darwin arm64, Node.js
v24.22.1, on mains power; 10 saves per cell after one of warm-up, 6 after a rest, 3 starts per row.
Milliseconds: median (smallest to largest). It ran alone, at a load average of 3.77 at the start and
1.4 at the end; the versions are those of "Tested" above. "Not run" are the two edits the row
without the generator step leaves out, "not served" is the type error the default NestJS loop
refuses. Every single time is in `results/watch-loop-2026-12-29.json`.

#### The scaffold with one resource (8 source files on Leyyo, 10 on NestJS)

From the save to the first answer with the new behaviour:

| Row                                                                                                                 | start of the command | a handler body   | a DTO field      | a new route      | a new file       | a type error     | a handler body after 20 s |
| ------------------------------------------------------------------------------------------------------------------- | -------------------- | ---------------- | ---------------- | ---------------- | ---------------- | ---------------- | ------------------------- |
| Leyyo: `npm run dev` (`leyyo extract --watch --run "node --import tsx src/main.ts"`)                                | 1207 (1156 to 1244)  | 552 (545 to 594) | 571 (550 to 589) | 597 (577 to 628) | 619 (595 to 659) | 550 (538 to 573) | 550 (546 to 554)          |
| Leyyo without the generator step: `DEPLOY_ENV=development node --watch --import tsx src/main.ts` (not the scaffold) | 367 (366 to 383)     | 601 (592 to 621) | 608 (595 to 628) | not run          | not run          | 610 (594 to 648) | 976 (692 to 1422)         |
| NestJS: `npm run start:dev` (`nest start --watch`, tsc)                                                             | 1106 (1089 to 1154)  | 518 (510 to 524) | 535 (513 to 560) | 541 (523 to 557) | 561 (554 to 590) | not served       | 528 (515 to 564)          |
| NestJS: `nest start --watch -b swc`                                                                                 | 641 (597 to 646)     | 553 (543 to 573) | 558 (534 to 607) | 551 (540 to 577) | 591 (586 to 605) | 555 (542 to 578) | 548 (536 to 555)          |
| NestJS: `nest start --watch -b swc --type-check`                                                                    | 620 (619 to 624)     | 533 (521 to 547) | 546 (509 to 604) | 524 (519 to 547) | 567 (555 to 587) | 538 (516 to 546) | 528 (509 to 531)          |

From the save to the verdict of the type check, in the rows whose loop has one:

| Row                                                     | a handler body   | a DTO field      | a new route      | a new file       | a type error     |
| ------------------------------------------------------- | ---------------- | ---------------- | ---------------- | ---------------- | ---------------- |
| NestJS: `npm run start:dev` (`nest start --watch`, tsc) | 291 (284 to 313) | 318 (310 to 339) | 320 (314 to 339) | 343 (333 to 365) | 293 (291 to 317) |
| NestJS: `nest start --watch -b swc --type-check`        | 292 (284 to 308) | 322 (315 to 340) | 322 (314 to 337) | 352 (343 to 367) | 296 (290 to 314) |

The commands a loop leaves to the developer, each run to its end:

| Side   | Command                           | ms               |
| ------ | --------------------------------- | ---------------- |
| Leyyo  | `leyyo extract`, nothing to write | 817 (787 to 901) |
| Leyyo  | `leyyo extract --check`           | 823 (799 to 876) |
| Leyyo  | `tsc --noEmit`                    | 555 (539 to 588) |
| NestJS | `tsc --noEmit`                    | 630 (614 to 639) |

#### With 30 more resources (98 source files on Leyyo, 190 on NestJS)

From the save to the first answer with the new behaviour:

| Row                                                                                                                 | start of the command | a handler body   | a DTO field      | a new route      | a new file       | a type error     | a handler body after 20 s |
| ------------------------------------------------------------------------------------------------------------------- | -------------------- | ---------------- | ---------------- | ---------------- | ---------------- | ---------------- | ------------------------- |
| Leyyo: `npm run dev` (`leyyo extract --watch --run "node --import tsx src/main.ts"`)                                | 1450 (1405 to 1548)  | 614 (594 to 638) | 726 (704 to 740) | 759 (742 to 776) | 770 (763 to 791) | 613 (595 to 641) | 613 (609 to 642)          |
| Leyyo without the generator step: `DEPLOY_ENV=development node --watch --import tsx src/main.ts` (not the scaffold) | 448 (448 to 508)     | 684 (674 to 714) | 687 (675 to 711) | not run          | not run          | 684 (669 to 702) | 789 (733 to 1682)         |
| NestJS: `npm run start:dev` (`nest start --watch`, tsc)                                                             | 1311 (1303 to 1319)  | 549 (537 to 596) | 566 (557 to 574) | 563 (555 to 577) | 599 (587 to 618) | not served       | 543 (535 to 553)          |
| NestJS: `nest start --watch -b swc`                                                                                 | 707 (704 to 765)     | 583 (579 to 602) | 583 (566 to 630) | 588 (586 to 613) | 632 (608 to 637) | 584 (566 to 598) | 594 (578 to 628)          |
| NestJS: `nest start --watch -b swc --type-check`                                                                    | 729 (715 to 731)     | 565 (556 to 578) | 549 (540 to 571) | 557 (551 to 630) | 593 (581 to 606) | 565 (550 to 577) | 552 (538 to 610)          |

From the save to the verdict of the type check, in the rows whose loop has one:

| Row                                                     | a handler body   | a DTO field      | a new route      | a new file       | a type error     |
| ------------------------------------------------------- | ---------------- | ---------------- | ---------------- | ---------------- | ---------------- |
| NestJS: `npm run start:dev` (`nest start --watch`, tsc) | 309 (296 to 321) | 336 (327 to 347) | 332 (315 to 344) | 366 (356 to 377) | 316 (300 to 330) |
| NestJS: `nest start --watch -b swc --type-check`        | 307 (295 to 324) | 329 (315 to 342) | 330 (310 to 343) | 362 (350 to 379) | 310 (295 to 327) |

The commands a loop leaves to the developer, each run to its end:

| Side   | Command                           | ms                |
| ------ | --------------------------------- | ----------------- |
| Leyyo  | `leyyo extract`, nothing to write | 958 (931 to 995)  |
| Leyyo  | `leyyo extract --check`           | 967 (955 to 1039) |
| Leyyo  | `tsc --noEmit`                    | 672 (648 to 705)  |
| NestJS | `tsc --noEmit`                    | 759 (744 to 818)  |

#### What the numbers say

The answer is asked for every 20 ms, so a difference of 20 to 40 ms between two cells is within
what the command can tell apart. "Equal" is where the ranges of two cells overlap.

- **A save on the scaffold: NestJS is ahead by 34 to 58 ms.** The default NestJS loop answers after 518
  to 561 ms, the Leyyo loop after 552 to 619 ms. The ranges of a body, a route and a file do not
  touch; those of a field overlap. Against `nest start --watch -b swc` a body is equal (552 against
  553 ms), and a field and a file overlap.
- **With 30 more resources a body is 65 ms behind** (614 against 549 ms, the ranges touch) **and a field,
  a route or a file 160 to 196 ms** (726 to 770 against 563 to 599 ms, the ranges apart): these three
  wait for the generator, which reads the package again; a body restarts before it.
- **A save after 20 seconds of rest**: equal on the scaffold, 550 ms (546 to 554) against 528 ms (515 to
  564); 613 against 543 ms with 30 more resources. Plain `node --watch` (the row without the
  generator step) loses 375 ms there and up to 820 ms in one save: on macOS it learns of the change
  from the folder, which is reported late after a rest. The Leyyo loop did too until `@leyyo/cli`
  2.0.205 (767 to 1430 ms in four saves after 18 seconds with 2.0.204), and watches each file since.
- **A type error: the cells are not like with like.** The Leyyo loop serves the wrong code after
  550 ms (613 ms on the larger project) and prints a warning beside it, which the command does not
  time. The default NestJS loop never serves it and says so after 293 ms (316 ms). The SWC row
  serves it after 555 ms (584 ms) and says nothing; with `--type-check` it serves it after 538 ms
  (565 ms) and prints the error after 296 ms (310 ms).
- **The type check of the NestJS loops ends before the restart does**: on the default loop the verdict
  comes 291 to 343 ms after the save on the scaffold and 309 to 366 ms on the larger project, 217 to
  240 ms before the first answer with the new behaviour.
- **The start of the command: NestJS is ahead**, 1106 ms (1089 to 1154) against 1207 ms (1156 to 1244)
  on the scaffold and 1311 ms (1303 to 1319) against 1450 ms (1405 to 1548) on the larger project,
  from three starts each. The generator runs once in it: without that step the Leyyo project starts in
  367 and 448 ms. The SWC rows start in 620 to 641 ms and 707 to 729 ms.
- **What the loop of `leyyo extract` costs** shows at the start (840 and 1000 ms) and in the saves that wait
  for the generator on the larger project. In the other saves the loop is faster than the row without
  the step (552 against 601 ms for a body), because it waits 100 ms after a change and `node --watch`
  200 ms; so that row no longer says what the step costs in a save.
- **30 more resources** add 62 ms to a body in the Leyyo loop and 151 to 162 ms to a field, a route and
  a file, and 22 to 38 ms in the default NestJS loop. The projects are not the same size: 98 source
  files on Leyyo, 190 on NestJS.
- **The one-off commands.** `leyyo extract` with nothing to write takes 817 ms and
  `leyyo extract --check` 823 ms as commands of their own (958 and 967 ms on the larger project).
  `tsc --noEmit` is faster on the Leyyo project: 555 ms against 630 ms, and 672 ms against 759 ms
  with 98 files against 190; the ranges do not touch. A Leyyo project runs `leyyo extract --check`
  before it, and the two medians together are 1378 ms and 1639 ms, more than the NestJS command.

### Earlier runs

From the save to the first answer, medians in ms, Leyyo `npm run dev` against the default NestJS
loop. The files are `results/watch-loop-<date>.json`, with the time of the start for the earlier runs of
2026-12-29.

| Run               | `@leyyo/create`, `@leyyo/cli` | `@nestjs/cli` | One resource: a body | One resource: a new route | 30 more: a body  | 30 more: a new route | Start, one resource |
| ----------------- | ----------------------------- | ------------- | -------------------- | ------------------------- | ---------------- | -------------------- | ------------------- |
| 2026-12-06        | 2.0.52, 2.0.115               | 12.0.15       | 921 against 537      | 923 against 555           | 1133 against 570 | 1142 against 588     | 1109 against 1191   |
| 2026-12-27        | 2.0.128, 2.0.186              | 12.1.0        | 955 against 544      | 1113 against 556          | 1181 against 584 | 1355 against 599     | 1246 against 1130   |
| 2026-12-29, 13:02 | 2.0.144, 2.0.202              | 12.1.0        | 656 against 524      | 683 against 542           | 717 against 558  | 887 against 576      | 1235 against 1149   |
| 2026-12-29, 18:49 | 2.0.144, 2.0.204              | 12.1.0        | 711 against 516      | 754 against 528           | 775 against 548  | 916 against 560      | 1150 against 1063   |
| 2026-12-29, 20:34 | 2.0.147, 2.0.205              | 12.1.0        | 552 against 518      | 597 against 541           | 614 against 549  | 759 against 563      | 1207 against 1106   |

- **The last step, 157 to 161 ms, is `@leyyo/cli` 2.0.205**: the wait after a change went from 250 to
  100 ms, and on macOS each source file is watched, not only the folder. The two runs of that evening
  were made with the same command, but for the save after a rest.
- **The runs of 2026-12-27 and of 2026-12-29, 13:02 did not treat the two sides alike.** The command
  looked for the start line of the Leyyo application as JSON, which a development run writes as
  text; so it waited 60 seconds after every Leyyo save and not after a NestJS one. The same loop
  read about 55 ms slower for a body once both were waited for in the same way (18:49), so these two
  runs flatter Leyyo.
- **From 2026-12-27 to 13:02 on 2026-12-29 the Leyyo loop got 284 to 468 ms faster**: for a body the loop
  restarts before the generator runs since `@leyyo/cli` 2.0.201. The saves that wait for the
  generator fell too; what shortened them was not looked into.
- Since the run of 2026-12-27 the added file of the edits imports the namespace from
  `./leyyo/namespace.ts`, where the scaffold keeps it now, and the command asks the loops on
  `node:http`: on `fetch`, undici of Node.js 24.22 threw `setTypeOfService EINVAL` outside the
  promise when an app closed the socket while it restarted, and ended the first try after 2 h 23 min.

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
- **No generated file to keep current: NestJS is ahead.** The Leyyo loop runs `leyyo extract` at
  every save (before the restart, but for a save of bodies only) and a new handler changes a committed file; skipped, the check fails and the
  route is a 500, both by name (nvl-t900, nvl-t901). NestJS has no such step.
- **Lines per edit: NestJS writes fewer.** 4 lines against 7 for a route, 10 against 15 for a
  file, 2 against 3 for a DTO field; a body is 1 on both (nvl-t888 to nvl-t891).
- **The plain edits: equal.** A body, a DTO field, a route and a registered file are served by
  every row with nothing typed (nvl-t888 to nvl-t891).
- **A file registered nowhere: equal.** Every row restarts, answers 404 and names nothing
  (nvl-t892); `npm run check` of the Leyyo project and lint and build of the NestJS project pass
  with it (run by hand on 2026-12-04, not asserted).
- **The SWC builder is the same trade as the Leyyo loop.** With `--type-check` the code is still
  served and the error printed beside it (nvl-t895), as `npm run dev` does since `@leyyo/cli`
  2.0.177; without it the error is served silently. Only the tsc loop of the NestJS scaffold refuses.
- **A save to the first answer: NestJS is ahead, by little on the scaffold.** 518 to 561 ms on the default
  loop against 552 to 619 ms (34 to 58 ms more on Leyyo); after 20 seconds of rest the two are equal.
  With 30 more resources a body is 65 ms behind and a field, a route or a file 160 to 196 ms: those
  three wait for `leyyo extract`. On 2026-12-27 the Leyyo loop was 411 to 557 ms behind on the scaffold and
  597 to 756 ms with 30 more.
- **The verdict on a type error: NestJS has one 293 ms after the save** (316 ms on the larger
  project), on the default loop, and 296 and 310 ms on SWC with `--type-check`. The Leyyo loop warns
  after the restart; that time was not measured. `tsc --noEmit` by hand takes 555 ms (672 ms).
- **The start of the command: NestJS is ahead**, 1106 against 1207 ms on the scaffold and 1311 against
  1450 ms on the larger project; `leyyo extract` runs once in the start of Leyyo, and without it the
  project starts in 367 and 448 ms. `nest start --watch -b swc` starts in 641 and 707 ms.

## Not measured

- What `leyyo extract` alone adds to a save: the row without it runs on `node --watch`, which waits longer
  after a change than the Leyyo loop does.
- More than three starts per row.
- When the warning of a type error comes in the Leyyo loop.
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
