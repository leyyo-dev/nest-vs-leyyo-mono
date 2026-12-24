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

Tested (2026-12-12; the times below were measured on 2026-12-04 with the versions their section
names): Node.js 24.22.1, TypeScript 6.0.3; `@leyyo/core` 2.0.216, `@leyyo/server` 2.0.105 on
`@leyyo/server-node` 2.0.27, `@leyyo/common-http` 2.0.74, `@leyyo/security` 2.0.35, `@leyyo/cli`
2.0.120 (`leyyo gen`, through `@leyyo/cli-runner` 2.0.78), `@leyyo/build` 2.0.62
(`leyyo-build manifest`); `@nestjs/common`, `@nestjs/core` and `@nestjs/platform-express` 12.6.3,
`@nestjs/cli` 12.0.15, `@nestjs/mapped-types` 12.0.1, class-validator 0.15.1, class-transformer
0.5.1, `@swc/core` 1.16.22, `@swc/cli` 0.8.2.

Re-tested 2026-12-25 on the NestJS side: `@nestjs/common`, `@nestjs/core` and `@nestjs/platform-express` 12.7.6, `@nestjs/cli` 12.1.0. With `deleteOutDir: false` the second `nest build` writes the same files again as on 12.0. npm now installs `@nestjs/cli` below `build-cost/nest` and not at the root, so the suite looks a command up as `npm exec` does: in the application's `node_modules/.bin` first, then in the repository's. The measured tables below are still those of 2026-12-04.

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
about nine minutes (18 commands, 8 rounds at each size; the run of 2026-12-04 took 526 s on an
Apple M3 Max, and the command prints how long it took); nothing else should build or test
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

Measured 2026-12-04: Node.js v24.22.1, darwin arm64, Apple M3 Max (16 cores); TypeScript 6.0.3; `@leyyo/cli` 2.0.115, `@leyyo/build` 2.0.51, `@leyyo/core` 2.0.167; `@nestjs/cli` 12.0.15, `@swc/core` 1.16.22, `@swc/cli` 0.8.2; 7 runs per row after one that is not counted; the whole run took 526 s.

### The application at each size

| Areas | Routes | Leyyo, source           | NestJS, source          |
| ----- | ------ | ----------------------- | ----------------------- |
| 20    | 101    | 186 files, 3526 lines   | 123 files, 1962 lines   |
| 200   | 1001   | 1806 files, 34846 lines | 1203 files, 19422 lines |

### The builds side by side

| Step                               | Areas | Leyyo              | NestJS             | NestJS command                      | Comparison                 |
| ---------------------------------- | ----- | ------------------ | ------------------ | ----------------------------------- | -------------------------- |
| Cold build                         | 20    | 2.02 s (1.98–2.04) | 1.02 s (1.00–1.04) | `nest build` (tsc)                  | NestJS 50 % less           |
| Cold build                         | 200   | 5.26 s (5.17–5.32) | 2.09 s (2.05–2.24) | `nest build` (tsc)                  | NestJS 60 % less           |
| Cold build                         | 20    | 2.02 s (1.98–2.04) | 0.72 s (0.71–0.74) | `nest build` (tsc), no declarations | NestJS 65 % less           |
| Cold build                         | 200   | 5.26 s (5.17–5.32) | 1.55 s (1.52–1.76) | `nest build` (tsc), no declarations | NestJS 71 % less           |
| Cold build                         | 20    | 2.02 s (1.98–2.04) | 1.02 s (1.00–1.05) | `nest build -b swc --type-check`    | NestJS 50 % less           |
| Cold build                         | 200   | 5.26 s (5.17–5.32) | 1.87 s (1.84–1.96) | `nest build -b swc --type-check`    | NestJS 64 % less           |
| Cold build                         | 20    | 2.02 s (1.98–2.04) | 0.56 s (0.55–0.57) | `nest build -b swc`, no type check  | NestJS 72 % less           |
| Cold build                         | 200   | 5.26 s (5.17–5.32) | 0.94 s (0.94–1.08) | `nest build -b swc`, no type check  | NestJS 82 % less           |
| Rebuild after one changed file     | 20    | 2.03 s (2.00–2.06) | 1.02 s (1.01–1.10) | `nest build` (tsc)                  | NestJS 50 % less           |
| Rebuild after one changed file     | 200   | 5.34 s (5.30–5.55) | 2.24 s (2.16–2.30) | `nest build` (tsc)                  | NestJS 58 % less           |
| Rebuild after one changed file     | 20    | 2.03 s (2.00–2.06) | 1.03 s (1.01–1.07) | `nest build -b swc --type-check`    | NestJS 49 % less           |
| Rebuild after one changed file     | 200   | 5.34 s (5.30–5.55) | 1.95 s (1.93–2.03) | `nest build -b swc --type-check`    | NestJS 63 % less           |
| Rebuild after one changed file     | 20    | 2.03 s (2.00–2.06) | 0.57 s (0.57–0.62) | `nest build -b swc`, no type check  | NestJS 72 % less           |
| Rebuild after one changed file     | 200   | 5.34 s (5.30–5.55) | 1.11 s (1.08–1.14) | `nest build -b swc`, no type check  | NestJS 79 % less           |
| Rebuild, incremental cache by hand | 20    | 0.38 s (0.38–0.38) | 0.67 s (0.65–0.70) | `nest build`, `deleteOutDir: false` | Leyyo 43 % less            |
| Rebuild, incremental cache by hand | 200   | 0.64 s (0.64–0.70) | 1.11 s (1.05–1.21) | `nest build`, `deleteOutDir: false` | Leyyo 42 % less            |
| Type check only                    | 20    | 0.71 s (0.69–0.74) | 0.66 s (0.66–0.69) | `tsc --noEmit`                      | equal (the ranges overlap) |
| Type check only                    | 200   | 1.45 s (1.41–1.50) | 1.02 s (1.00–1.03) | `tsc --noEmit`                      | NestJS 30 % less           |

The Leyyo column is `npm run build` in the build rows (`tsc -p tsconfig.build.json --incremental` in the row of the cache by hand) and `tsc --noEmit` in the last. Comparison: (NestJS − Leyyo) / NestJS of the medians.

### 20 areas: every command

| Step                               | Side   | Command                                                                                                                                  | Median (min–max)   | Peak RSS, median |
| ---------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ---------------- |
| Cold build                         | Leyyo  | `npm run build`: `leyyo gen`, `rimraf dist`, `tsc`, the assets, `leyyo-build manifest`                                                   | 2.02 s (1.98–2.04) | 445 MB           |
| Cold build                         | NestJS | `npm run build`: `nest build` (tsc, the default builder)                                                                                 | 1.02 s (1.00–1.04) | 388 MB           |
| Cold build                         | NestJS | `nest build --builder swc` (no type check)                                                                                               | 0.56 s (0.55–0.57) | 274 MB           |
| Cold build                         | NestJS | `nest build --builder swc --type-check`                                                                                                  | 1.02 s (1.00–1.05) | 492 MB           |
| Cold build                         | NestJS | `nest build -p tsconfig.plain.json`: tsc without declarations and without the incremental cache, the emit of the Leyyo build             | 0.72 s (0.71–0.74) | 387 MB           |
| Rebuild after one changed file     | Leyyo  | `npm run build`                                                                                                                          | 2.03 s (2.00–2.06) | 446 MB           |
| Rebuild after one changed file     | NestJS | `npm run build`: `nest build` (tsc)                                                                                                      | 1.02 s (1.01–1.10) | 388 MB           |
| Rebuild after one changed file     | NestJS | `nest build --builder swc`                                                                                                               | 0.57 s (0.57–0.62) | 278 MB           |
| Rebuild after one changed file     | NestJS | `nest build --builder swc --type-check`                                                                                                  | 1.03 s (1.01–1.07) | 498 MB           |
| Rebuild after one changed file     | Leyyo  | by hand, not in the scaffold: `tsc -p tsconfig.build.json --incremental --tsBuildInfoFile .tsbuildinfo`, `dist` kept                     | 0.38 s (0.38–0.38) | 262 MB           |
| Rebuild after one changed file     | NestJS | by hand, not in the scaffold: `nest build -c nest-cli.keep.json` (`deleteOutDir: false`), so the incremental cache of `nest new` is read | 0.67 s (0.65–0.70) | 363 MB           |
| Type check only                    | Leyyo  | `npm run x:type`: `tsc --noEmit`                                                                                                         | 0.71 s (0.69–0.74) | 314 MB           |
| Type check only                    | NestJS | `npm run x:type`: `tsc --noEmit`                                                                                                         | 0.66 s (0.66–0.69) | 270 MB           |
| Type check only                    | Leyyo  | `leyyo gen --check`, the first step of `npm run check` of `leyyo new`                                                                    | 0.81 s (0.79–0.83) | 450 MB           |
| `leyyo gen` alone                  | Leyyo  | `leyyo gen`, its type records deleted before                                                                                             | 0.81 s (0.79–0.86) | 447 MB           |
| `leyyo gen` alone                  | Leyyo  | `leyyo gen` again, nothing changed                                                                                                       | 0.80 s (0.79–0.85) | 447 MB           |
| The other steps of the Leyyo build | Leyyo  | `tsc -p tsconfig.build.json`, no `dist`                                                                                                  | 0.58 s (0.57–0.60) | 327 MB           |
| The other steps of the Leyyo build | Leyyo  | `leyyo-build manifest`                                                                                                                   | 0.30 s (0.30–0.32) | 242 MB           |

### 200 areas: every command

| Step                               | Side   | Command                                                                                                                                  | Median (min–max)   | Peak RSS, median |
| ---------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ---------------- |
| Cold build                         | Leyyo  | `npm run build`: `leyyo gen`, `rimraf dist`, `tsc`, the assets, `leyyo-build manifest`                                                   | 5.26 s (5.17–5.32) | 625 MB           |
| Cold build                         | NestJS | `npm run build`: `nest build` (tsc, the default builder)                                                                                 | 2.09 s (2.05–2.24) | 518 MB           |
| Cold build                         | NestJS | `nest build --builder swc` (no type check)                                                                                               | 0.94 s (0.94–1.08) | 320 MB           |
| Cold build                         | NestJS | `nest build --builder swc --type-check`                                                                                                  | 1.87 s (1.84–1.96) | 620 MB           |
| Cold build                         | NestJS | `nest build -p tsconfig.plain.json`: tsc without declarations and without the incremental cache, the emit of the Leyyo build             | 1.55 s (1.52–1.76) | 517 MB           |
| Rebuild after one changed file     | Leyyo  | `npm run build`                                                                                                                          | 5.34 s (5.30–5.55) | 617 MB           |
| Rebuild after one changed file     | NestJS | `npm run build`: `nest build` (tsc)                                                                                                      | 2.24 s (2.16–2.30) | 547 MB           |
| Rebuild after one changed file     | NestJS | `nest build --builder swc`                                                                                                               | 1.11 s (1.08–1.14) | 325 MB           |
| Rebuild after one changed file     | NestJS | `nest build --builder swc --type-check`                                                                                                  | 1.95 s (1.93–2.03) | 621 MB           |
| Rebuild after one changed file     | Leyyo  | by hand, not in the scaffold: `tsc -p tsconfig.build.json --incremental --tsBuildInfoFile .tsbuildinfo`, `dist` kept                     | 0.64 s (0.64–0.70) | 370 MB           |
| Rebuild after one changed file     | NestJS | by hand, not in the scaffold: `nest build -c nest-cli.keep.json` (`deleteOutDir: false`), so the incremental cache of `nest new` is read | 1.11 s (1.05–1.21) | 447 MB           |
| Type check only                    | Leyyo  | `npm run x:type`: `tsc --noEmit`                                                                                                         | 1.45 s (1.41–1.50) | 468 MB           |
| Type check only                    | NestJS | `npm run x:type`: `tsc --noEmit`                                                                                                         | 1.02 s (1.00–1.03) | 379 MB           |
| Type check only                    | Leyyo  | `leyyo gen --check`, the first step of `npm run check` of `leyyo new`                                                                    | 1.87 s (1.85–1.93) | 532 MB           |
| `leyyo gen` alone                  | Leyyo  | `leyyo gen`, its type records deleted before                                                                                             | 1.88 s (1.86–1.95) | 533 MB           |
| `leyyo gen` alone                  | Leyyo  | `leyyo gen` again, nothing changed                                                                                                       | 1.88 s (1.85–1.90) | 536 MB           |
| The other steps of the Leyyo build | Leyyo  | `tsc -p tsconfig.build.json`, no `dist`                                                                                                  | 2.08 s (2.07–2.15) | 628 MB           |
| The other steps of the Leyyo build | Leyyo  | `leyyo-build manifest`                                                                                                                   | 0.89 s (0.87–0.91) | 473 MB           |

### The size of the output

| Areas | Build                                       | `.js`               | `.js.map`           | `.d.ts`            | Other            | `dist` in all        |
| ----- | ------------------------------------------- | ------------------- | ------------------- | ------------------ | ---------------- | -------------------- |
| 20    | Leyyo, `npm run build`                      | 187 files, 728 kB   | 187 files, 156 kB   | –                  | 4 files, 278 kB  | 378 files, 1163 kB   |
| 20    | NestJS, `nest build` (tsc)                  | 123 files, 157 kB   | 123 files, 86 kB    | 123 files, 30 kB   | –                | 369 files, 273 kB    |
| 20    | NestJS, `nest build --builder swc`          | 123 files, 176 kB   | 123 files, 152 kB   | –                  | –                | 246 files, 328 kB    |
| 20    | NestJS, `nest build -p tsconfig.plain.json` | 123 files, 157 kB   | 123 files, 86 kB    | –                  | –                | 246 files, 243 kB    |
| 200   | Leyyo, `npm run build`                      | 1807 files, 7198 kB | 1807 files, 1544 kB | –                  | 4 files, 2780 kB | 3618 files, 11522 kB |
| 200   | NestJS, `nest build` (tsc)                  | 1203 files, 1563 kB | 1203 files, 861 kB  | 1203 files, 305 kB | –                | 3609 files, 2729 kB  |
| 200   | NestJS, `nest build --builder swc`          | 1203 files, 1755 kB | 1203 files, 1526 kB | –                  | –                | 2406 files, 3281 kB  |
| 200   | NestJS, `nest build -p tsconfig.plain.json` | 1203 files, 1563 kB | 1203 files, 861 kB  | –                  | –                | 2406 files, 2424 kB  |

### The files of `leyyo gen` at each size

| Areas | File                          | Size   | Holds                              |
| ----- | ----------------------------- | ------ | ---------------------------------- |
| 20    | `src/assets/leyyo/types.json` | 16 kB  | 20 types, 101 handler signatures   |
| 20    | `src/leyyo.lazy.gen.ts`       | 0 kB   | 0 records of @Lazy() classes       |
| 200   | `src/assets/leyyo/types.json` | 160 kB | 200 types, 1001 handler signatures |
| 200   | `src/leyyo.lazy.gen.ts`       | 0 kB   | 0 records of @Lazy() classes       |

### Reading the numbers

Other applications were open on the machine during the run; the lowest and the highest of the
seven runs of a row are at most 0.25 s apart, so the rows are told apart well beyond their ranges.

- **The build of the scaffold: NestJS is ahead on every builder.** `npm run build` of Leyyo is
  2.02 s at 20 areas and 5.26 s at 200; `nest build` on tsc is 1.02 s and 2.09 s (50 % and 60 %
  less, 1.0 s and 3.2 s), SWC with `--type-check` 1.02 s and 1.87 s, SWC without a type check
  0.56 s and 0.94 s (72 % and 82 % less, 1.5 s and 4.3 s). From 20 to 200 areas the Leyyo build
  grows 2.6 times, `nest build` on tsc 2.0 times, SWC alone 1.7 times.
- **Where the Leyyo build spends it.** Its steps alone, at 20 and at 200 areas: `leyyo gen`
  0.81 s and 1.88 s, `tsc` 0.58 s and 2.08 s, `leyyo-build manifest` 0.30 s and 0.89 s; the rest
  (`npm run`, `rimraf`, the assets) is 0.3 to 0.4 s. `leyyo gen` is 40 % and 36 % of the build,
  the manifest 15 % and 17 %; NestJS has neither step.
- **The compiler alone.** `tsc -p tsconfig.build.json` of Leyyo against `nest build` with the
  same emit options (no declarations, no cache), both without `npm run`: 0.58 s against 0.72 s at
  20 areas (Leyyo 0.14 s less), 2.08 s against 1.55 s at 200 (NestJS 0.53 s less). The Leyyo
  compiler has 1.8 times the lines and writes 4.6 times the JavaScript. With declarations, as
  `nest new` sets it, `nest build` is 2.09 s (2.05–2.24) at 200 areas, equal to the 2.08 s
  (2.07–2.15) of the Leyyo `tsc` step.
- **`leyyo gen` does not get cheaper when nothing changed.** With its type records deleted it
  takes 0.81 s and 1.88 s; again with nothing changed 0.80 s and 1.88 s; `leyyo gen --check`
  0.81 s and 1.87 s. The ranges overlap in all three at both sizes: it writes nothing the second
  time (nvl-t970) and reads everything again. Its peak memory is 447 MB and 533 MB.
- **A rebuild after one changed file costs a cold build on both sides**, as nvl-t972 says of the
  files: Leyyo 2.03 s and 5.34 s, `nest build` on tsc 1.02 s and 2.24 s, SWC with `--type-check`
  1.03 s and 1.95 s, SWC alone 0.57 s and 1.11 s. NestJS is ahead by the same 49 % to 79 % as
  cold.
- **With the cache kept by hand the compiler step of Leyyo is ahead**: 0.38 s against 0.67 s at
  20 areas, 0.64 s against 1.11 s at 200 (43 % and 42 % less; 0.3 s and 0.5 s). The rows are not
  the same thing: the Leyyo row is `tsc` alone, the NestJS row is its whole build. A Leyyo build
  also runs `leyyo gen` (0.81 s, 1.88 s) and the manifest (0.30 s, 0.89 s), which no cache
  shortens; the three medians added are about 1.5 s and 3.4 s, above the NestJS row. That sum was
  not run as one row.
- **The type check alone: equal at 20 areas, NestJS ahead at 200.** `tsc --noEmit` is 0.71 s
  (0.69–0.74) against 0.66 s (0.66–0.69) at 20 areas, and 1.45 s against 1.02 s at 200 (30 %,
  0.43 s), for 1.8 times the lines. `npm run check` of `leyyo new` runs `leyyo gen --check`
  before it, another 0.81 s and 1.87 s.
- **Memory.** The peak of the Leyyo build is 445 MB and 625 MB, of `nest build` on tsc 388 MB and
  518 MB, of SWC alone 274 MB and 320 MB; SWC with `--type-check` is 492 MB and 620 MB, as the
  Leyyo build.
- **The output.** The Leyyo build writes 728 kB of JavaScript at 20 areas and 7,198 kB at 200,
  `nest build` on tsc 157 kB and 1,563 kB: 4.6 times at both sizes, for 1.5 times the files and
  1.8 times the source lines. SWC writes 12 % more JavaScript than tsc on NestJS and source maps
  1.8 times as large. The four other files of the Leyyo `dist` (the manifest, `llms.md`, the type
  records, `.gitkeep`) are 278 kB and 2,780 kB, of which the type records are 16 kB and 160 kB.
  `dist` in all is 1,163 kB against 273 kB and 11,522 kB against 2,729 kB, 4.2 times.

## What `leyyo gen` writes

For this application one file, `src/assets/leyyo/types.json`: the input and output of each
handler that the runtime has to know (sixteen handler signatures at three areas, nvl-t970). Up to
`@leyyo/cli` 2.0.166 it also held the record interfaces the services answer with (three types);
since 2.0.167 the contract's DTOs are enough and the types are `{}`. `src/leyyo.lazy.gen.ts`
stays the empty module of the scaffold while no class is `@Lazy()`; `src/leyyo.models.gen.ts` is
not written (no entity, literal or enum). A second run with nothing changed writes nothing and
prints nothing, and `leyyo gen --check` exits 0 (nvl-t970). The files are committed, as
`leyyo new` sets a project up.

`leyyo gen` is not a type check: with the type error of the next section in a service,
`leyyo gen --check` exits 0 and prints nothing (nvl-t970). The sizes at 20 and 200 areas are in
the results.

## The output

At three areas (nvl-t971):

| Build                       | `.js` | `.js.map` | `.d.ts` | Other                                                                                                                              | Next to `dist`               |
| --------------------------- | ----- | --------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Leyyo, `npm run build`      | 33    | 33        | none    | `leyyo.manifest.json`, `leyyo.summary.json` (since `@leyyo/build` 2.0.68), `llms.md`, `assets/leyyo/types.json`, `assets/.gitkeep` | nothing                      |
| NestJS, `nest build` (tsc)  | 21    | 21        | 21      | nothing                                                                                                                            | `tsconfig.build.tsbuildinfo` |
| NestJS, `nest build -b swc` | 21    | 21        | none    | nothing                                                                                                                            | nothing                      |

The emitted JavaScript of the Leyyo application is more than three times the bytes of the NestJS
one for the same routes (nvl-t971; 4.6 times at 20 and at 200 areas in the measured run): tsc writes the standard decorators out in full, since no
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

| The mistake                                                                                                                                  | Leyyo, `npm run build`                                                                                                                                                                                                                                                                                                                        | NestJS, `nest build` (tsc)                                                                                                                                                                                                                          | NestJS, `nest build -b swc`                                                                                                                                          | NestJS, `nest build -b swc --type-check`                                                             | Test                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------- |
| A type error: the price of a new bike taken from its name, a string where a number is declared                                               | **fails** at `tsc`: `src/areas/bike/bike.service.ts(32,47): error TS2322: Type 'string' is not assignable to type 'number'.`; the manifest step is not reached; `tsc` has emitted, and that `dist` started answers `POST /bikes` with 500, `leyyo.core.handler.invalid-output`, `$.price: expected leyyo.core.Integer, got string`            | **fails**: `src/areas/bikes/bikes.service.ts:18:44 - error TS2345: Argument of type 'string' is not assignable to parameter of type 'number'.` with the source line; `tsc` has emitted, and that `dist` started answers 201 with `"price":"Gravel"` | **passes**, `Successfully compiled: 15 files with swc`; the application answers 201 with `"price":"Gravel"`                                                          | **fails**: the same TS2345, `Found 1 type error(s) during compilation.`; SWC does not run, no `dist` | nvl-t974, nvl-t975, nvl-t976, nvl-t977 |
| `@Get` above the class, where a method was meant                                                                                             | **passes** every step (`leyyo gen`, `tsc`, the manifest); the process stops at the import: `DeveloperError: @leyyo.http.Get cannot be used on a class (BikeController); allowed: method`                                                                                                                                                      | **fails**: `src/areas/bikes/bikes.controller.ts:9:1 - error TS1238: Unable to resolve signature of class decorator when called as an expression.`                                                                                                   | **passes**; the process stops at the import: `TypeError: Cannot read properties of undefined (reading 'value')` in `request-mapping.decorator.js`, no line of NestJS | **fails**: the same TS1238                                                                           | nvl-t978, nvl-t979                     |
| A misspelt name in the decorator that says what a field is: `@Field('leyyo.core.Intger')` on Leyyo, `@IsIntt()` of class-validator on NestJS | **passes** every step, and `leyyo gen --check` too; the process does not start: `application start failed`, `leyyo.core.handler.unknown-type`, `velo.shop.BikeController.create names a type no loaded module defines: "leyyo.core.Intger" in the field NewBikeDto.price`; its fix ends with `Near names registered now: leyyo.core.Integer.` | **fails**: `src/areas/bikes/dto/create-bike.dto.ts:1:10 - error TS2724: '"class-validator"' has no exported member named 'IsIntt'. Did you mean 'IsInt'?`                                                                                           | **passes**; the process does not start: `SyntaxError: The requested module 'class-validator' does not provide an export named 'IsIntt'`                              | **fails**: the same TS2724                                                                           | nvl-t980                               |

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
- **The misspelt name.** NestJS is ahead on tsc and on SWC with `--type-check`: its validators
  are imported functions, so the build fails with the name it expected (`Did you mean 'IsInt'?`).
  On Leyyo the built-in types of `@Field` are named in a string, and no step of the build reads
  it. The start does: it resolves the type names of every mounted handler and fails before the
  server listens, with the handler, the field and the name (nvl-t980). It offers the name meant:
  since `@leyyo/core` 2.0.199 the near names of this error (`near` in its params and the last
  sentence of its fix, since 2.0.195) cover the built-in types too, so its fix ends with
  `Near names registered now: leyyo.core.Integer.` and its params have
  `near: ["leyyo.core.Integer"]`, as NestJS's `Did you mean 'IsInt'?`. That is where the SWC
  build of NestJS, which passes, stops too, with a `SyntaxError` of Node.js at the import; so
  against SWC alone the two are equal in when, and each message names what to change; the
  `SyntaxError` of the SWC build does not offer the name. Leyyo's fix also speaks of an import and
  of a renamed FQN. On `@leyyo/core`
  2.0.167 the Leyyo application started and the first request of that route was a 500.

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
- **A misspelt name in a field decorator: NestJS is ahead on when** on tsc and on SWC with
  `--type-check`, which fail the build; the Leyyo build passes and the start fails. Both offer the
  name meant (`Did you mean 'IsInt'?`, and since `@leyyo/core` 2.0.199 `Near names registered
now: leyyo.core.Integer.`): equal on the message. Against SWC alone both builds pass and neither
  process starts; there Leyyo's message offers the name and the `SyntaxError` does not (nvl-t980).
- **A type error: equal** between the Leyyo build, `nest build` on tsc and SWC with
  `--type-check`: all three fail (nvl-t974, nvl-t975, nvl-t977). SWC with `--type-check` is the
  only one that leaves no `dist` behind (nvl-t977).
- **A rebuild after one changed file: equal in what is reused.** No build of either scaffold
  reuses the work of the build before (nvl-t972); both can with a cache kept by hand (nvl-t973).
  In time each rebuild costs its cold build, so NestJS is ahead as below.
- **The steps of a build: NestJS is ahead.** `nest build` is one command with nothing generated
  before it; the Leyyo script has five steps, and a build that calls the compiler without
  `leyyo gen` can lose a lazy route without a word (nvl-t981).
- **The code of an area: NestJS writes less**, 6 files and 96 lines against 9 files and 174
  (nvl-t969).
- **The emitted JavaScript: NestJS is smaller**, less than a third of the bytes for the same
  routes (nvl-t971); in the measured run 157 kB against 728 kB at 20 areas and 1,563 kB against
  7,198 kB at 200, about a fifth. `dist` in all is about a quarter.
- **The build, cold and after one changed file: NestJS is ahead on every builder.** Against the
  2.02 s and 5.26 s of `npm run build` of Leyyo at 20 and 200 areas: `nest build` on tsc 1.02 s
  and 2.09 s (50 % and 60 % less), SWC with `--type-check` 1.02 s and 1.87 s (50 % and 64 %), SWC
  alone 0.56 s and 0.94 s (72 % and 82 %). The rebuild is the same on both sides as cold.
- **The type check alone: equal at 20 areas** (0.71 s and 0.66 s, the ranges overlap), **NestJS
  ahead at 200** (1.02 s against 1.45 s, 30 % less).
- **Memory: NestJS is lower on tsc and on SWC alone** (388 MB and 274 MB against 445 MB at 20
  areas, 518 MB and 320 MB against 625 MB at 200); SWC with `--type-check` is as the Leyyo build
  (492 MB, 620 MB).
- **The compiler alone at 200 areas: NestJS is ahead** with the emit options of Leyyo (1.55 s
  against 2.08 s) and equal with its own (2.09 s); at 20 areas the Leyyo `tsc` step is 0.14 s
  less.

Where Leyyo is ahead: the application a failed build leaves behind answers 500 instead of the
wrong value, by its output check (nvl-t974); the message of the decorator on the wrong target
names the decorator, the class and the allowed target, where the SWC build of NestJS stops with
a `TypeError` of `@nestjs/common` that names neither (nvl-t978, nvl-t979); and the SWC build without
`--type-check`, the fast one, lets all three mistakes through (nvl-t976, nvl-t979, nvl-t980). In
the times: the compiler step with the cache kept by hand, 0.38 s against 0.67 s and 0.64 s
against 1.11 s, a row that leaves out `leyyo gen` and the manifest (see "Reading the numbers").

## Findings against Leyyo

1. `@Field('leyyo.core.Intger')`, a misspelt built-in type, passes `leyyo gen`,
   `leyyo gen --check`, `tsc` and `leyyo-build manifest`; the start is refused with
   `leyyo.core.handler.unknown-type` (nvl-t980; until the start resolved the type names of its
   handlers the first request of the route answered 500, `leyyo.core.type.unknown`). The
   generator already reads every `@Field`; it could refuse a name that no imported package
   defines. Since `@leyyo/core` 2.0.199 the error offers `leyyo.core.Integer` among its near names
   (on 2.0.196 it did not: the near names did not cover the built-in types).
2. `@Get('/extra')` above a class passes every step of `npm run build` (nvl-t978); known from
   `../mistakes` (nvl-t107), here for the build: no step of it looks at the target of a decorator.
3. A failed `npm run build` leaves a `dist` that starts, without its manifest (nvl-t974): the
   script removes `dist`, `tsc` emits beside its errors, and the chain stops before
   `leyyo-build manifest`. `noEmitOnError` in the scaffold's `tsconfig.build.json` would leave
   nothing. `nest build` on tsc leaves its `dist` the same way (nvl-t975).
4. A build that runs `tsc` without `leyyo gen` mounts no route of a new `@Lazy()` controller, and
   neither the build nor the start says so (nvl-t981); `leyyo gen --check` does.
5. The emitted JavaScript is more than three times that of the NestJS application for the same
   routes (nvl-t971): 4.6 times in the measured run, 728 kB against 157 kB at 20 areas and
   7,198 kB against 1,563 kB at 200. The manifest and `llms.md` add 262 kB and 2,620 kB.
6. `npm run build` of the scaffold takes 2 to 2.5 times `nest build` on tsc (2.02 s against
   1.02 s at 20 areas, 5.26 s against 2.09 s at 200) and 3.6 to 5.6 times SWC without a type
   check. `leyyo gen` and `leyyo-build manifest`, the two steps NestJS does not have, are 1.1 s
   of it at 20 areas and 2.8 s at 200.
7. `leyyo gen` with nothing changed takes as long as with its records deleted (0.80 s and 0.81 s
   at 20 areas, 1.88 s and 1.88 s at 200), and `leyyo gen --check` the same: it has no cache of
   what it read. It is paid by every build and every `npm run check`.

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
