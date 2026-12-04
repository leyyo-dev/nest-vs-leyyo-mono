# The cost of building

What a build costs on each side, and what it buys (nvl-67 of leyyo/common-mono): `leyyo gen` and
`tsc` against `nest build`, on tsc (the default builder) and on SWC with and without its type
check as the SWC page of the NestJS documentation describes them, for the same application at two
sizes. The rows: a cold build, a rebuild after one changed file, the type check alone,
`leyyo gen` alone and what it writes, the size of the output, and what each build command does
with one deliberate type error and with two wrong uses of a decorator.

The topic has two parts. The suite (nvl-t967 to nvl-t982) asserts what does not depend on the
clock: what each side writes, what each build leaves in `dist`, what is written again, what
passes and what fails. The command `commands/measure.cjs` times the builds, one at a time.

Neighbours, not repeated here: `../footprint` (what a new application weighs and how fast it
starts), `../first-endpoint` (from an empty folder to the first endpoint, with the scaffolders'
own scripts, nvl-51), `../lazy-curve` (twenty areas written by hand on both sides; this topic
writes its areas with a generator instead, since it needs the same application at 20 and at 200
areas), `../mistakes` (a route decorator on the wrong target at the start of the process,
nvl-t107) and `../watch-loop` (the loop after a save, nvl-52: no watch mode is measured here).

Tested (2026-12-04): Node.js 24.22.1, TypeScript 6.0.3; `@leyyo/core` 2.0.167, `@leyyo/server`
2.0.77 on `@leyyo/server-node` 2.0.22, `@leyyo/common-http` 2.0.67, `@leyyo/security` 2.0.33,
`@leyyo/cli` 2.0.115 (`leyyo gen`, through `@leyyo/cli-runner` 2.0.66), `@leyyo/build` 2.0.51
(`leyyo-build manifest`); `@nestjs/common`, `@nestjs/core` and `@nestjs/platform-express` 12.6.3,
`@nestjs/cli` 12.0.15, `@nestjs/mapped-types` 12.0.1, class-validator 0.15.1, class-transformer
0.5.1, `@swc/core` 1.16.22, `@swc/cli` 0.8.2.

## The application

N feature areas of the Velo shop (bikes, rentals, riders, ... twenty nouns, then `bike2`,
`rental2`, ...), each a resource with five routes: the list, one record, create, change, remove,
kept in memory. `GET /ping` answers without an area. 20 areas are 101 routes, 200 areas 1,001.

Both sides lay an area out as their own resource generator does, with the handlers filled in:

| Side   | An area                                                                                                                                                                                                        | Files | Code lines |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ---------- |
| Leyyo  | the layout of `leyyo generate resource`, a class per file: the contract (`<name>.api.ts` with `@HttpApi`, its DTO and its four input classes), the controller that serves it, a record interface and a service | 9     | 174        |
| NestJS | the layout of `nest generate resource`: module, controller, service, two DTOs (class-validator on the first, `PartialType` of `@nestjs/mapped-types` on the second), entity                                    | 6     | 96         |

Lines are code lines: no blank lines, no comments (nvl-t969). Written once by hand: five files on
Leyyo (the entry, the setup with its config, the namespace, the ping), two on NestJS (the entry
with the global `ValidationPipe`, the ping). The file that lists the areas is written by the
generator too: `src/areas.ts` on Leyyo, one import per controller; `src/app.module.ts` on NestJS.

| Areas | Leyyo                     | NestJS                    |
| ----- | ------------------------- | ------------------------- |
| 20    | 181 files, 3,480 lines    | 121 files, 1,948 lines    |
| 200   | 1,801 files, 34,800 lines | 1,201 files, 19,408 lines |

(the generated part, nvl-t969). The Leyyo application is 1.8 times the lines of the NestJS one
for the same routes: the contract class is the larger half of the difference, and it is what the
Leyyo generator writes for a resource. A build is charged for the lines its side has to write.

Both applications answer the same requests the same way but for what is each framework's own
(nvl-t968): the list is `{ items, pagination }` on Leyyo and an array on NestJS, a wrong body is
422 on Leyyo and 400 on NestJS, a removal 204 and 200.

`leyyo/` and `nest/` keep the application with two areas, so that the lint, the type check and
the root build of the repository see real code; the suite checks that they are what the generator
writes (nvl-t967). Every other size is written into `.run-*` of the topic by
`commands/generate.cjs`, built there and removed.

## The builds

| Row                                | Side   | Command                                                                                                                | From                                                        |
| ---------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| The build                          | Leyyo  | `npm run build`: `leyyo gen && rimraf dist && tsc -p tsconfig.build.json && <copy src/assets> && leyyo-build manifest` | the script of `leyyo new`                                   |
| The build                          | NestJS | `npm run build`: `nest build`                                                                                          | the script of `nest new`; tsc is the default builder        |
| The build on SWC                   | NestJS | `nest build --builder swc`                                                                                             | the SWC page of the NestJS documentation; no type check     |
| The build on SWC with a type check | NestJS | `nest build --builder swc --type-check`                                                                                | the same page                                               |
| The type check alone               | both   | `tsc --noEmit`                                                                                                         | `npm run check` of `leyyo new` runs it; `nest new` has none |
| The generated files alone          | Leyyo  | `leyyo gen`, `leyyo gen --check`                                                                                       | the first step of `build` and of `check` of `leyyo new`     |
| The build without declarations     | NestJS | `nest build -p tsconfig.plain.json` (`declaration: false`, `incremental: false`)                                       | by hand: the emit options of the Leyyo build                |
| The rebuild with a cache kept      | Leyyo  | `tsc -p tsconfig.build.json --incremental --tsBuildInfoFile .tsbuildinfo`, without `rimraf dist`                       | by hand: not in the scaffold                                |
| The rebuild with a cache kept      | NestJS | `nest build -c nest-cli.keep.json` (`deleteOutDir: false`)                                                             | by hand: `nest new` sets `deleteOutDir: true`               |

The compiler options are those of the scaffolds where they touch the build: the Leyyo build emits
JavaScript and source maps (no declarations, no incremental cache), `nest new` sets `declaration`,
`removeComments`, `incremental` and `sourceMap`. Both type-check with `strict` and the further
checks of the repository's `tsconfig.base.json` (the schematic of `nest new` 12 has `strict` on
by default; the further checks are those of this repository, the same on both sides). TypeScript
is the same 6.0.3 on both sides. The NestJS application is an ES module project as `nest new`
writes one, so SWC needs no `.swcrc`.

There is no community row beside SWC: it is the builder the NestJS documentation itself offers
for speed. The webpack and rspack builders of the CLI bundle the application; see "Not measured".

## Run it

```sh
npm test -w @leyyo/nest-vs-leyyo-build-cost                          # nvl-t967 to nvl-t981, about 20 s
NVL_BUILD_COST_FULL=1 npm test -w @leyyo/nest-vs-leyyo-build-cost    # and nvl-t982: measure.cjs --quick
node workspaces/build-cost/commands/measure.cjs                      # the real run: 20 and 200 areas, 7 runs per row
node workspaces/build-cost/commands/measure.cjs --quick              # 2 and 3 areas, one run: does it work
node workspaces/build-cost/commands/measure.cjs --sizes 20,200,1000 --runs 5
node workspaces/build-cost/commands/generate.cjs --out .run-200 --areas 200   # only write the applications
node workspaces/build-cost/commands/generate.cjs --sample            # rewrite the two areas of leyyo/ and nest/
```

It needs the Node.js of `.nvmrc` and the root `npm install`; no container. The real run takes
about ten minutes (18 commands, 8 rounds at each size; the round at 200 areas took 45 to 50 s on
a busy Apple M3 Max, and the command prints how long it took); nothing else should build or test
beside it, since every row is a compiler that uses several cores. It prints the tables below as
Markdown and writes every run to `results/build-cost-<date>.json`. The generated applications
are about 20 MB with their `dist` at 200 areas and stay inside the topic (`.run-measure-<areas>/`, removed at the
end, also after a failure or Ctrl+C): they must resolve the packages of the repository.

## Method

1. **Generate.** `commands/generate.cjs` writes both applications at the size into
   `.run-measure-<areas>/leyyo` and `/nest`: the hand-written files of `leyyo/` and `nest/`, their
   `package.json`, tsconfigs and `nest-cli.json`, and N areas.
2. **One command at a time.** Every row is a process of its own, started when the one before it
   has ended; never two at once. The rows run in the order of the table, so the two sides
   alternate; one round of all rows is not counted (it fills the file cache of the operating
   system for every command alike), then 7 rounds are. The table gives the median with the lowest
   and the highest run.
3. **The clock** is the wall clock around the command, as a developer waits for it, `npm run`
   included where the row is a script of `package.json` (the same on both sides). **The memory**
   is the peak resident set size of the largest process of the command, read by `/usr/bin/time`
   from outside.
4. **Cold** is no `dist` and no incremental cache; the generated files of `leyyo gen` are there,
   as they are committed in a Leyyo project (the row "`leyyo gen`, its type records deleted
   before" is the one without them). **After one changed file** is the same command again after
   one string of one service changed, `dist` and what the build before left in place.
5. **The output** is counted after each build: files and bytes of `dist` by kind.
6. **The comparison** is that of `../lazy`: (NestJS − Leyyo) / NestJS of the medians, and "equal"
   where the ranges of the runs overlap.

What the numbers do not say:

- They are builds of generated code: areas that look alike, no dependency between areas, no
  heavy types. A real application of 200 areas has types that cost more to check than these.
- The two applications are not the same number of lines (see "The application"): the Leyyo build
  compiles 1.8 times the code for the same routes, because that is what its side writes.
- `npm run` costs the same fraction of a second on both sides; it weighs most at 20 areas.
- A CI machine with two cores, a container with a memory limit and a cold file cache are other
  numbers; the type check of `--type-check` runs beside SWC and needs a second core to be free.
- A build is not the loop after a save: `../watch-loop`.

## Results

RESULTS-PENDING

## What `leyyo gen` writes

For this application one file, `src/assets/leyyo/types.json`: the record interfaces the
controllers answer with and the input and output of each handler that the runtime has to know
(three types and sixteen handler signatures at three areas, nvl-t970). `src/leyyo.lazy.gen.ts`
stays the empty module of the scaffold while no class is `@Lazy()`; `src/leyyo.models.gen.ts` is
not written (no entity, literal or enum). A second run with nothing changed writes nothing and
prints nothing, and `leyyo gen --check` exits 0 (nvl-t970). The files are committed, as
`leyyo new` sets a project up.

`leyyo gen` is not a type check: with the type error of the next section in a service,
`leyyo gen --check` exits 0 and prints nothing (nvl-t970). The sizes at 20 and 200 areas are in
the results.

## The output

At three areas (nvl-t971):

| Build                       | `.js` | `.js.map` | `.d.ts` | Other                                                                          | Next to `dist`               |
| --------------------------- | ----- | --------- | ------- | ------------------------------------------------------------------------------ | ---------------------------- |
| Leyyo, `npm run build`      | 34    | 34        | none    | `leyyo.manifest.json`, `llms.md`, `assets/leyyo/types.json`, `assets/.gitkeep` | nothing                      |
| NestJS, `nest build` (tsc)  | 21    | 21        | 21      | nothing                                                                        | `tsconfig.build.tsbuildinfo` |
| NestJS, `nest build -b swc` | 21    | 21        | none    | nothing                                                                        | nothing                      |

The emitted JavaScript of the Leyyo application is more than three times the bytes of the NestJS
one for the same routes (nvl-t971): tsc writes the standard decorators out in full, since no
runtime runs them natively yet, where a legacy decorator is one helper call; and the Leyyo side
has more source. The bytes at 20 and 200 areas are in the results. The application built by SWC
answers as the one built by tsc (nvl-t971).

## A second build

After one changed file every build of the scaffolds writes every file of `dist` again
(nvl-t972): `npm run build` of Leyyo removes `dist` first and has no cache; `nest build` on tsc
has the `incremental` option of `nest new` and writes `tsconfig.build.tsbuildinfo`, but with
`deleteOutDir: true` the CLI deletes that file together with `dist` before it compiles, so the
cache is written by every build and read by none; SWC compiles every file.

With the cache kept by hand both sides write only what changed (nvl-t973): on Leyyo
`tsc --incremental` without the `rimraf` step writes the service's `.js` and its map, 2 of 50
files; on NestJS `deleteOutDir: false` writes the service's `.js`, its map and the declarations
of the service and of the four files that import it, 7 of 45. Neither scaffold is set up so, and
both then keep the output of a deleted source file in `dist`, which is what the two scaffolds
avoid by deleting it.

## What each build checks, and what it lets through

Three mistakes, each through every build command (the exit code, then the built application):

| The mistake                                                                                                                                  | Leyyo, `npm run build`                                                                                                                                                                                                                                                                                                             | NestJS, `nest build` (tsc)                                                                                                                                                                                                                          | NestJS, `nest build -b swc`                                                                                                                                          | NestJS, `nest build -b swc --type-check`                                                             | Test                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------- |
| A type error: the price of a new bike taken from its name, a string where a number is declared                                               | **fails** at `tsc`: `src/areas/bike/bike.service.ts(32,47): error TS2322: Type 'string' is not assignable to type 'number'.`; the manifest step is not reached; `tsc` has emitted, and that `dist` started answers `POST /bikes` with 500, `leyyo.core.handler.invalid-output`, `$.price: expected leyyo.core.Integer, got string` | **fails**: `src/areas/bikes/bikes.service.ts:18:44 - error TS2345: Argument of type 'string' is not assignable to parameter of type 'number'.` with the source line; `tsc` has emitted, and that `dist` started answers 201 with `"price":"Gravel"` | **passes**, `Successfully compiled: 15 files with swc`; the application answers 201 with `"price":"Gravel"`                                                          | **fails**: the same TS2345, `Found 1 type error(s) during compilation.`; SWC does not run, no `dist` | nvl-t974, nvl-t975, nvl-t976, nvl-t977 |
| `@Get` above the class, where a method was meant                                                                                             | **passes** every step (`leyyo gen`, `tsc`, the manifest); the process stops at the import: `DeveloperError: @leyyo.http.Get cannot be used on a class (BikeController); allowed: method`                                                                                                                                           | **fails**: `src/areas/bikes/bikes.controller.ts:9:1 - error TS1238: Unable to resolve signature of class decorator when called as an expression.`                                                                                                   | **passes**; the process stops at the import: `TypeError: Cannot read properties of undefined (reading 'value')` in `request-mapping.decorator.js`, no line of NestJS | **fails**: the same TS1238                                                                           | nvl-t978, nvl-t979                     |
| A misspelt name in the decorator that says what a field is: `@Field('leyyo.core.Intger')` on Leyyo, `@IsIntt()` of class-validator on NestJS | **passes** every step, and `leyyo gen --check` too; the application starts and logs nothing about it; `GET /bikes` is 200; the first `POST /bikes` is a 500, the log: `leyyo.core.type.unknown`, `Unknown type "leyyo.core.Intger"`                                                                                                | **fails**: `src/areas/bikes/dto/create-bike.dto.ts:1:10 - error TS2724: '"class-validator"' has no exported member named 'IsIntt'. Did you mean 'IsInt'?`                                                                                           | **passes**; the process does not start: `SyntaxError: The requested module 'class-validator' does not provide an export named 'IsIntt'`                              | **fails**: the same TS2724                                                                           | nvl-t980                               |

Reading it:

- **The type error.** The Leyyo build, `nest build` on tsc and SWC with `--type-check` all stop
  it. Both tsc builds leave a `dist` that starts, since tsc emits beside its errors
  (`noEmitOnError` is off in both scaffolds); only SWC with `--type-check` leaves nothing. Of the
  two applications left behind, the NestJS one answers the wrong value; the Leyyo one answers 500
  on that route, because the runtime checks what a handler returns against its `@Output`
  (nvl-t974). It keeps the record all the same, so the list of that area is a 500 from then on
  (nvl-t974). SWC alone ships the error (nvl-t976).
- **The decorator on the wrong target.** NestJS is ahead on tsc and on SWC with `--type-check`:
  the legacy decorators of TypeScript are typed by their target, so the build fails with the
  file and the line (nvl-t979). A standard decorator has one signature for every target, so
  nothing of the Leyyo build sees it; the process says it at the import, with the decorator, the
  class and what is allowed (nvl-t978; the message in full is in `../mistakes`, nvl-t107). SWC
  alone builds it, and the NestJS process then stops with a `TypeError` of a file of
  `@nestjs/common` (nvl-t979).
- **The misspelt name.** NestJS is ahead on every builder: its validators are imported functions,
  so tsc fails with the name it expected, and even the SWC build, which passes, gives a process
  that does not start (nvl-t980). On Leyyo the built-in types of `@Field` are named in a string;
  the build, the start and every other route are fine, and the first request to the route that
  uses the field answers 500 (nvl-t980). The log names the type and how to fix it, but a test or
  a caller has to reach that route first.

## What silently breaks if a step is forgotten

| The step                              | Leyyo                                                                                                                                                                                                                                                                                                                                                                | NestJS                                                                                                                                                                 |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The generated files (`leyyo gen`)     | `npm run build` runs it first, so the script cannot forget it. A build that calls the compiler alone (`tsc -p tsconfig.build.json`) after a `@Lazy()` controller was added passes, and the route is a 404, `leyyo.http.RouteNotFoundError`, with nothing in the log; `leyyo gen --check` fails: `leyyo.cli.gen.open`, `2 generated files are out of date` (nvl-t981) | no generated file: nothing to forget                                                                                                                                   |
| The type check                        | part of `npm run build` (`tsc`)                                                                                                                                                                                                                                                                                                                                      | part of `nest build` on tsc; on SWC it is the flag `--type-check` (or `typeCheck: true` in `nest-cli.json`), and without it the build passes with the error (nvl-t976) |
| The manifest (`leyyo-build manifest`) | the last step of the script; a failed `tsc` leaves a `dist` without it (nvl-t974)                                                                                                                                                                                                                                                                                    | no such file                                                                                                                                                           |
| Registering what was written          | a controller nobody imports is a 404; `leyyo generate resource` adds the import itself (`../first-endpoint`, nvl-t509)                                                                                                                                                                                                                                               | a module nobody imports is a 404; `nest generate resource` adds it itself, `--skip-import` does not (`../first-endpoint`, nvl-t510, nvl-t518)                          |
| A stale `dist` after a failed build   | left by `tsc` (nvl-t974)                                                                                                                                                                                                                                                                                                                                             | left by `nest build` on tsc (nvl-t975); not by SWC with `--type-check` (nvl-t977)                                                                                      |

## Where NestJS is ahead or equal

- **A decorator on the wrong target: NestJS is ahead** on tsc and on SWC with `--type-check`:
  the build fails with the file and the line (nvl-t979), where every step of the Leyyo build
  passes and the process stops at the import (nvl-t978).
- **A misspelt name in a field decorator: NestJS is ahead** on every builder: tsc and SWC with
  `--type-check` fail the build, SWC alone gives a process that does not start; the Leyyo build
  and start pass, and the first request of that route is a 500 (nvl-t980).
- **A type error: equal** between the Leyyo build, `nest build` on tsc and SWC with
  `--type-check`: all three fail (nvl-t974, nvl-t975, nvl-t977). SWC with `--type-check` is the
  only one that leaves no `dist` behind (nvl-t977).
- **A rebuild after one changed file: equal.** No build of either scaffold reuses the work of
  the build before (nvl-t972); both can with a cache kept by hand (nvl-t973).
- **The steps of a build: NestJS is ahead.** `nest build` is one command with nothing generated
  before it; the Leyyo script has five steps, and a build that calls the compiler without
  `leyyo gen` can lose a lazy route without a word (nvl-t981).
- **The code of an area: NestJS writes less**, 6 files and 96 lines against 9 files and 174
  (nvl-t969).
- **The emitted JavaScript: NestJS is smaller**, less than a third of the bytes for the same
  routes (nvl-t971).
- The times: see "Results"; the rows where NestJS is ahead are marked there by the comparison
  column.

Where Leyyo is ahead: the application a failed build leaves behind answers 500 instead of the
wrong value, by its output check (nvl-t974); the message of the decorator on the wrong target
names the decorator, the class and the allowed target, where the SWC build of NestJS stops with
a `TypeError` of `@nestjs/common` that names neither (nvl-t978, nvl-t979); and the SWC build without
`--type-check`, the fast one, lets all three mistakes through (nvl-t976, nvl-t979, nvl-t980).

## Findings against Leyyo

1. `@Field('leyyo.core.Intger')`, a misspelt built-in type, passes `leyyo gen`,
   `leyyo gen --check`, `tsc` and `leyyo-build manifest`, and the start logs nothing; the first
   request of the route answers 500, `leyyo.core.type.unknown`: `Unknown type "leyyo.core.Intger"`
   (nvl-t980). The generator already reads every `@Field`; it could refuse a name that no
   imported package defines.
2. `@Get('/extra')` above a class passes every step of `npm run build` (nvl-t978); known from
   `../mistakes` (nvl-t107), here for the build: no step of it looks at the target of a decorator.
3. A failed `npm run build` leaves a `dist` that starts, without its manifest (nvl-t974): the
   script removes `dist`, `tsc` emits beside its errors, and the chain stops before
   `leyyo-build manifest`. `noEmitOnError` in the scaffold's `tsconfig.build.json` would leave
   nothing. `nest build` on tsc leaves its `dist` the same way (nvl-t975).
4. A build that runs `tsc` without `leyyo gen` mounts no route of a new `@Lazy()` controller, and
   neither the build nor the start says so (nvl-t981); `leyyo gen --check` does.
5. The emitted JavaScript is more than three times that of the NestJS application for the same
   routes (nvl-t971).

## Not measured

- The watch modes (`leyyo gen --watch --run`, `nest start --watch`, with and without SWC):
  `../watch-loop`.
- The webpack and rspack builders of `nest build`: they bundle the application into one file,
  another output than the folders compared here.
- A monorepo build (`nest build --all`, `leyyo gen -w`), project references, and `tsc -b`.
- TypeScript 7 (the native compiler) on either side: the repository builds with 6.0.3.
- A cold file cache, a CI machine, a container with limits; Linux. The real run is macOS arm64.
- `npm run check` of `leyyo new` as a whole (lint, format and tests beside the type check) and the
  lint of `nest new` (oxlint): only the type check and `leyyo gen --check` are rows.
- `typeCheck: true` in `nest-cli.json` instead of the flag; the documentation gives both, the
  flag was run.
- A real application: the areas are generated and alike (see "What the numbers do not say").
- The second and third mistakes of the table through `npm run x:type` on NestJS, and `tsc
--noEmit` with the misspelt validator: the build rows were run.
