# The cost of building

What a build costs on each side, and what it buys (nvl-67 of leyyo/common-mono): `leyyo extract` and
`tsc` against `nest build`, on tsc (the default builder) and on SWC with and without its type
check as the SWC page of the NestJS documentation describes them, for the same application at two
sizes. The rows: a cold build, a rebuild after one changed file, the type check alone,
`leyyo extract` alone and what it writes, the size of the output, and what each build command does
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
2.0.120 (`leyyo extract`, through `@leyyo/cli-runner` 2.0.78), `@leyyo/build` 2.0.62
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

| Row                                | Side   | Command                                                                                                                    | From                                                        |
| ---------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| The build                          | Leyyo  | `npm run build`: `leyyo extract && rimraf dist && tsc -p tsconfig.build.json && <copy src/assets> && leyyo-build manifest` | the script of `leyyo new`                                   |
| The build                          | NestJS | `npm run build`: `nest build`                                                                                              | the script of `nest new`; tsc is the default builder        |
| The build on SWC                   | NestJS | `nest build --builder swc`                                                                                                 | the SWC page of the NestJS documentation; no type check     |
| The build on SWC with a type check | NestJS | `nest build --builder swc --type-check`                                                                                    | the same page                                               |
| The type check alone               | both   | `tsc --noEmit`                                                                                                             | `npm run check` of `leyyo new` runs it; `nest new` has none |
| The generated files alone          | Leyyo  | `leyyo extract`, `leyyo extract --check`                                                                                   | the first step of `build` and of `check` of `leyyo new`     |
| The build without declarations     | NestJS | `nest build -p tsconfig.plain.json` (`declaration: false`, `incremental: false`)                                           | by hand: the emit options of the Leyyo build                |
| The rebuild with a cache kept      | Leyyo  | `tsc -p tsconfig.build.json --incremental --tsBuildInfoFile .tsbuildinfo`, without `rimraf dist`                           | by hand: not in the scaffold                                |
| The rebuild with a cache kept      | NestJS | `nest build -c nest-cli.keep.json` (`deleteOutDir: false`)                                                                 | by hand: `nest new` sets `deleteOutDir: true`               |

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
npm test -w @leyyo/vs-nest-build-cost                          # nvl-t967 to nvl-t981, about 20 s
NVL_BUILD_COST_FULL=1 npm test -w @leyyo/vs-nest-build-cost    # and nvl-t982: measure.cjs --quick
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
4. **Cold** is no `dist` and no incremental cache; the generated files of `leyyo extract` are there,
   as they are committed in a Leyyo project (the row "`leyyo extract`, its type records deleted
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

Measured 2026-12-27: Node.js v24.22.1, darwin arm64, Apple M3 Max (16 cores); TypeScript 6.0.3; `@leyyo/cli` 2.0.185, `@leyyo/build` 2.0.77, `@leyyo/core` 2.0.319; `@nestjs/cli` 12.1.0, `@swc/core` 1.16.22, `@swc/cli` 0.8.2; 7 runs per row after one that is not counted; the whole run took 551 s. Started at a load average of 2.67 (the protocol's threshold of 4); another session's work raised it to 7.25 by the end, yet the spread of each row stayed within a few percent.

### The application at each size

| Areas | Routes | Leyyo, source           | NestJS, source          |
| ----- | ------ | ----------------------- | ----------------------- |
| 20    | 101    | 185 files, 3513 lines   | 123 files, 1962 lines   |
| 200   | 1001   | 1805 files, 34833 lines | 1203 files, 19422 lines |

### The builds side by side

| Step                               | Areas | Leyyo              | NestJS             | NestJS command                      | Comparison                 |
| ---------------------------------- | ----- | ------------------ | ------------------ | ----------------------------------- | -------------------------- |
| Cold build                         | 20    | 2.15 s (2.03–2.19) | 1.07 s (1.03–1.12) | `nest build` (tsc)                  | NestJS 50 % less           |
| Cold build                         | 200   | 5.59 s (5.44–5.73) | 2.04 s (2.03–2.16) | `nest build` (tsc)                  | NestJS 64 % less           |
| Cold build                         | 20    | 2.15 s (2.03–2.19) | 0.74 s (0.68–0.77) | `nest build` (tsc), no declarations | NestJS 66 % less           |
| Cold build                         | 200   | 5.59 s (5.44–5.73) | 1.53 s (1.51–1.57) | `nest build` (tsc), no declarations | NestJS 73 % less           |
| Cold build                         | 20    | 2.15 s (2.03–2.19) | 1.07 s (1.00–1.10) | `nest build -b swc --type-check`    | NestJS 50 % less           |
| Cold build                         | 200   | 5.59 s (5.44–5.73) | 1.90 s (1.87–1.97) | `nest build -b swc --type-check`    | NestJS 66 % less           |
| Cold build                         | 20    | 2.15 s (2.03–2.19) | 0.59 s (0.57–0.63) | `nest build -b swc`, no type check  | NestJS 72 % less           |
| Cold build                         | 200   | 5.59 s (5.44–5.73) | 1.04 s (1.00–1.05) | `nest build -b swc`, no type check  | NestJS 81 % less           |
| Rebuild after one changed file     | 20    | 2.16 s (2.02–2.18) | 1.08 s (1.03–1.13) | `nest build` (tsc)                  | NestJS 50 % less           |
| Rebuild after one changed file     | 200   | 5.61 s (5.59–5.70) | 2.16 s (2.15–2.27) | `nest build` (tsc)                  | NestJS 62 % less           |
| Rebuild after one changed file     | 20    | 2.16 s (2.02–2.18) | 1.08 s (1.04–1.12) | `nest build -b swc --type-check`    | NestJS 50 % less           |
| Rebuild after one changed file     | 200   | 5.61 s (5.59–5.70) | 2.02 s (2.00–2.17) | `nest build -b swc --type-check`    | NestJS 64 % less           |
| Rebuild after one changed file     | 20    | 2.16 s (2.02–2.18) | 0.61 s (0.59–0.65) | `nest build -b swc`, no type check  | NestJS 72 % less           |
| Rebuild after one changed file     | 200   | 5.61 s (5.59–5.70) | 1.19 s (1.17–1.20) | `nest build -b swc`, no type check  | NestJS 79 % less           |
| Rebuild, incremental cache by hand | 20    | 0.39 s (0.37–0.41) | 0.66 s (0.63–0.69) | `nest build`, `deleteOutDir: false` | Leyyo 41 % less            |
| Rebuild, incremental cache by hand | 200   | 0.61 s (0.61–0.65) | 1.03 s (1.02–1.04) | `nest build`, `deleteOutDir: false` | Leyyo 41 % less            |
| Type check only                    | 20    | 0.76 s (0.70–0.79) | 0.70 s (0.66–0.71) | `tsc --noEmit`                      | equal (the ranges overlap) |
| Type check only                    | 200   | 1.41 s (1.39–1.47) | 1.01 s (1.01–1.13) | `tsc --noEmit`                      | NestJS 28 % less           |

The Leyyo column is `npm run build` in the build rows (`tsc -p tsconfig.build.json --incremental` in the row of the cache by hand) and `tsc --noEmit` in the last. Comparison: (NestJS − Leyyo) / NestJS of the medians.

### 20 areas: every command

| Step                               | Side   | Command                                                                                                                                  | Median (min–max)   | Peak RSS, median |
| ---------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ---------------- |
| Cold build                         | Leyyo  | `npm run build`: `leyyo extract`, `rimraf dist`, `tsc`, the assets, `leyyo-build manifest`                                               | 2.15 s (2.03–2.19) | 477 MB           |
| Cold build                         | NestJS | `npm run build`: `nest build` (tsc, the default builder)                                                                                 | 1.07 s (1.03–1.12) | 389 MB           |
| Cold build                         | NestJS | `nest build --builder swc` (no type check)                                                                                               | 0.59 s (0.57–0.63) | 274 MB           |
| Cold build                         | NestJS | `nest build --builder swc --type-check`                                                                                                  | 1.07 s (1.00–1.10) | 500 MB           |
| Cold build                         | NestJS | `nest build -p tsconfig.plain.json`: tsc without declarations and without the incremental cache, the emit of the Leyyo build             | 0.74 s (0.68–0.77) | 391 MB           |
| Rebuild after one changed file     | Leyyo  | `npm run build`                                                                                                                          | 2.16 s (2.02–2.18) | 479 MB           |
| Rebuild after one changed file     | NestJS | `npm run build`: `nest build` (tsc)                                                                                                      | 1.08 s (1.03–1.13) | 387 MB           |
| Rebuild after one changed file     | NestJS | `nest build --builder swc`                                                                                                               | 0.61 s (0.59–0.65) | 277 MB           |
| Rebuild after one changed file     | NestJS | `nest build --builder swc --type-check`                                                                                                  | 1.08 s (1.04–1.12) | 502 MB           |
| Rebuild after one changed file     | Leyyo  | by hand, not in the scaffold: `tsc -p tsconfig.build.json --incremental --tsBuildInfoFile .tsbuildinfo`, `dist` kept                     | 0.39 s (0.37–0.41) | 266 MB           |
| Rebuild after one changed file     | NestJS | by hand, not in the scaffold: `nest build -c nest-cli.keep.json` (`deleteOutDir: false`), so the incremental cache of `nest new` is read | 0.66 s (0.63–0.69) | 377 MB           |
| Type check only                    | Leyyo  | `npm run x:type`: `tsc --noEmit`                                                                                                         | 0.76 s (0.70–0.79) | 326 MB           |
| Type check only                    | NestJS | `npm run x:type`: `tsc --noEmit`                                                                                                         | 0.70 s (0.66–0.71) | 269 MB           |
| Type check only                    | Leyyo  | `leyyo extract --check`, the first step of `npm run check` of `leyyo new`                                                                | 0.87 s (0.82–0.88) | 481 MB           |
| `leyyo extract` alone              | Leyyo  | `leyyo extract`, its type records deleted before                                                                                         | 0.87 s (0.84–0.89) | 479 MB           |
| `leyyo extract` alone              | Leyyo  | `leyyo extract` again, nothing changed                                                                                                   | 0.86 s (0.83–0.88) | 480 MB           |
| The other steps of the Leyyo build | Leyyo  | `tsc -p tsconfig.build.json`, no `dist`                                                                                                  | 0.60 s (0.58–0.61) | 331 MB           |
| The other steps of the Leyyo build | Leyyo  | `leyyo-build manifest`                                                                                                                   | 0.33 s (0.32–0.34) | 245 MB           |

### 200 areas: every command

| Step                               | Side   | Command                                                                                                                                  | Median (min–max)   | Peak RSS, median |
| ---------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ---------------- |
| Cold build                         | Leyyo  | `npm run build`: `leyyo extract`, `rimraf dist`, `tsc`, the assets, `leyyo-build manifest`                                               | 5.59 s (5.44–5.73) | 631 MB           |
| Cold build                         | NestJS | `npm run build`: `nest build` (tsc, the default builder)                                                                                 | 2.04 s (2.03–2.16) | 540 MB           |
| Cold build                         | NestJS | `nest build --builder swc` (no type check)                                                                                               | 1.04 s (1.00–1.05) | 321 MB           |
| Cold build                         | NestJS | `nest build --builder swc --type-check`                                                                                                  | 1.90 s (1.87–1.97) | 625 MB           |
| Cold build                         | NestJS | `nest build -p tsconfig.plain.json`: tsc without declarations and without the incremental cache, the emit of the Leyyo build             | 1.53 s (1.51–1.57) | 518 MB           |
| Rebuild after one changed file     | Leyyo  | `npm run build`                                                                                                                          | 5.61 s (5.59–5.70) | 630 MB           |
| Rebuild after one changed file     | NestJS | `npm run build`: `nest build` (tsc)                                                                                                      | 2.16 s (2.15–2.27) | 551 MB           |
| Rebuild after one changed file     | NestJS | `nest build --builder swc`                                                                                                               | 1.19 s (1.17–1.20) | 325 MB           |
| Rebuild after one changed file     | NestJS | `nest build --builder swc --type-check`                                                                                                  | 2.02 s (2.00–2.17) | 620 MB           |
| Rebuild after one changed file     | Leyyo  | by hand, not in the scaffold: `tsc -p tsconfig.build.json --incremental --tsBuildInfoFile .tsbuildinfo`, `dist` kept                     | 0.61 s (0.61–0.65) | 366 MB           |
| Rebuild after one changed file     | NestJS | by hand, not in the scaffold: `nest build -c nest-cli.keep.json` (`deleteOutDir: false`), so the incremental cache of `nest new` is read | 1.03 s (1.02–1.04) | 435 MB           |
| Type check only                    | Leyyo  | `npm run x:type`: `tsc --noEmit`                                                                                                         | 1.41 s (1.39–1.47) | 469 MB           |
| Type check only                    | NestJS | `npm run x:type`: `tsc --noEmit`                                                                                                         | 1.01 s (1.01–1.13) | 373 MB           |
| Type check only                    | Leyyo  | `leyyo extract --check`, the first step of `npm run check` of `leyyo new`                                                                | 2.19 s (2.18–2.21) | 601 MB           |
| `leyyo extract` alone              | Leyyo  | `leyyo extract`, its type records deleted before                                                                                         | 2.20 s (2.17–2.29) | 599 MB           |
| `leyyo extract` alone              | Leyyo  | `leyyo extract` again, nothing changed                                                                                                   | 2.19 s (2.15–2.27) | 597 MB           |
| The other steps of the Leyyo build | Leyyo  | `tsc -p tsconfig.build.json`, no `dist`                                                                                                  | 2.02 s (1.99–2.10) | 627 MB           |
| The other steps of the Leyyo build | Leyyo  | `leyyo-build manifest`                                                                                                                   | 0.93 s (0.92–0.97) | 472 MB           |

### The size of the output

| Areas | Build                                       | `.js`               | `.js.map`           | `.d.ts`            | Other            | `dist` in all        |
| ----- | ------------------------------------------- | ------------------- | ------------------- | ------------------ | ---------------- | -------------------- |
| 20    | Leyyo, `npm run build`                      | 186 files, 724 kB   | 186 files, 155 kB   | –                  | 5 files, 295 kB  | 377 files, 1175 kB   |
| 20    | NestJS, `nest build` (tsc)                  | 123 files, 157 kB   | 123 files, 86 kB    | 123 files, 30 kB   | –                | 369 files, 273 kB    |
| 20    | NestJS, `nest build --builder swc`          | 123 files, 176 kB   | 123 files, 152 kB   | –                  | –                | 246 files, 328 kB    |
| 20    | NestJS, `nest build -p tsconfig.plain.json` | 123 files, 157 kB   | 123 files, 86 kB    | –                  | –                | 246 files, 243 kB    |
| 200   | Leyyo, `npm run build`                      | 1806 files, 7193 kB | 1806 files, 1544 kB | –                  | 5 files, 2971 kB | 3617 files, 11708 kB |
| 200   | NestJS, `nest build` (tsc)                  | 1203 files, 1563 kB | 1203 files, 861 kB  | 1203 files, 305 kB | –                | 3609 files, 2729 kB  |
| 200   | NestJS, `nest build --builder swc`          | 1203 files, 1755 kB | 1203 files, 1526 kB | –                  | –                | 2406 files, 3281 kB  |
| 200   | NestJS, `nest build -p tsconfig.plain.json` | 1203 files, 1563 kB | 1203 files, 861 kB  | –                  | –                | 2406 files, 2424 kB  |

### The files of `leyyo extract` at each size

| Areas | File                          | Size   | Holds                            |
| ----- | ----------------------------- | ------ | -------------------------------- |
| 20    | `src/assets/leyyo/types.json` | 11 kB  | 0 types, 101 handler signatures  |
| 20    | `src/leyyo/gen/lazy.ts`       | 0 kB   | 0 records of @Lazy() classes     |
| 200   | `src/assets/leyyo/types.json` | 114 kB | 0 types, 1001 handler signatures |
| 200   | `src/leyyo/gen/lazy.ts`       | 0 kB   | 0 records of @Lazy() classes     |

### Reading the numbers

The lowest and the highest of the seven runs of a row are at most 0.3 s apart, so the rows are
told apart well beyond their ranges.

- **The build of the scaffold: NestJS is ahead on every builder.** `npm run build` of Leyyo is
  2.15 s at 20 areas and 5.59 s at 200; `nest build` on tsc is 1.07 s and 2.04 s (50 % and 64 %
  less, 1.1 s and 3.6 s), SWC with `--type-check` 1.07 s and 1.90 s, SWC without a type check
  0.59 s and 1.04 s (72 % and 81 % less, 1.6 s and 4.6 s). From 20 to 200 areas the Leyyo build
  grows 2.6 times, `nest build` on tsc 1.9 times, SWC alone 1.8 times.
- **Where the Leyyo build spends it.** Its steps alone, at 20 and at 200 areas: `leyyo extract`
  (as `--check`) 0.87 s and 2.19 s, `tsc` 0.60 s and 2.02 s, `leyyo-build manifest` 0.33 s and
  0.93 s; the rest (`npm run`, `rimraf`, the assets) is 0.35 to 0.45 s. `leyyo extract` is 40 % and
  39 % of the build, the manifest 15 % and 17 %; NestJS has neither step. At 200 areas `leyyo extract`
  took 1.88 s on 2026-12-04 (`@leyyo/cli` 2.0.115) and 2.19 s now (2.0.185).
- **The compiler alone.** `tsc -p tsconfig.build.json` of Leyyo against `nest build` with the
  same emit options (no declarations, no cache): 0.60 s against 0.74 s at 20 areas (Leyyo 0.14 s
  less), 2.02 s against 1.53 s at 200 (NestJS 0.49 s less). The Leyyo compiler has 1.8 times the
  lines and writes 4.6 times the JavaScript. With declarations, as `nest new` sets it,
  `nest build` is 2.04 s at 200 areas, equal to the 2.02 s of the Leyyo `tsc` step.
- **`leyyo extract` reads everything on every run** (nvl-t970): it writes nothing the second time,
  and `leyyo extract --check` costs what a run costs. Its peak memory is 481 MB and 601 MB. The watch
  of `leyyo dev` keeps its parsed files since `@leyyo/cli` 2.0.186 (cli-t1078); a build does not.
- **A rebuild after one changed file costs a cold build on both sides**, as nvl-t972 says of the
  files: Leyyo 2.16 s and 5.61 s, `nest build` on tsc 1.08 s and 2.16 s, SWC with `--type-check`
  1.08 s and 2.02 s, SWC alone 0.61 s and 1.19 s. NestJS is ahead by the same 50 % to 79 % as
  cold.
- **With the cache kept by hand the compiler step of Leyyo is ahead**: 0.39 s against 0.66 s at
  20 areas, 0.61 s against 1.03 s at 200 (41 % less at both; 0.3 s and 0.4 s). The rows are not
  the same thing: the Leyyo row is `tsc` alone, the NestJS row is its whole build. A Leyyo build
  also runs `leyyo extract` and the manifest, which no cache shortens; the three medians added are
  about 1.6 s and 3.7 s, above the NestJS row. That sum was not run as one row.
- **The type check alone: equal at 20 areas, NestJS ahead at 200.** `tsc --noEmit` is 0.76 s
  (0.70–0.79) against 0.70 s (0.66–0.71) at 20 areas, and 1.41 s against 1.01 s at 200 (28 %,
  0.40 s), for 1.8 times the lines. `npm run check` of `leyyo new` runs `leyyo extract --check`
  before it, another 0.87 s and 2.19 s.
- **Memory.** The peak of the Leyyo build is 477 MB and 631 MB, of `nest build` on tsc 389 MB and
  540 MB, of SWC alone 274 MB and 321 MB; SWC with `--type-check` is 500 MB and 625 MB, as the
  Leyyo build.
- **The output.** The Leyyo build writes 724 kB of JavaScript at 20 areas and 7,193 kB at 200,
  `nest build` on tsc 157 kB and 1,563 kB: 4.6 times at both sizes, for 1.5 times the files and
  1.8 times the source lines. SWC writes 12 % more JavaScript than tsc on NestJS. The other files
  of the Leyyo `dist` (the manifest, the summary, `llms.md`, the type records, `.gitkeep`) are
  295 kB and 2,971 kB. `dist` in all is 1,175 kB against 273 kB and 11,708 kB against 2,729 kB,
  4.3 times.

## What `leyyo extract` writes

For this application one file, `src/assets/leyyo/types.json`: the input and output of each
handler that the runtime has to know (sixteen handler signatures at three areas, nvl-t970). Up to
`@leyyo/cli` 2.0.166 it also held the record interfaces the services answer with (three types);
since 2.0.167 the contract's DTOs are enough and the types are `{}`. `src/leyyo/gen/lazy.ts`
stays the empty module of the scaffold while no class is `@Lazy()`; `src/leyyo.models.gen.ts` is
not written (no entity, literal or enum). A second run with nothing changed writes nothing and
prints nothing, and `leyyo extract --check` exits 0 (nvl-t970). The files are committed, as
`leyyo new` sets a project up.

`leyyo extract` is not a type check: with the type error of the next section in a service,
`leyyo extract --check` exits 0 and prints nothing (nvl-t970). The sizes at 20 and 200 areas are in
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
(nvl-t972): `npm run build` of Leyyo compiles into an empty `dist` and has no cache; `nest build` on tsc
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

| The mistake                                                                                                                                  | Leyyo, `npm run build`                                                                                                                                                                                                                                                                                                                                  | NestJS, `nest build` (tsc)                                                                                                                                                                                                                          | NestJS, `nest build -b swc`                                                                                                                                          | NestJS, `nest build -b swc --type-check`                                                             | Test                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------- |
| A type error: the price of a new bike taken from its name, a string where a number is declared                                               | **fails** at `tsc`: `src/areas/bike/bike.service.ts(32,47): error TS2322: Type 'string' is not assignable to type 'number'.`; no `dist` is left, or the one of the last good build; the `dist` that `tsc` alone emits, started, answers `POST /bikes` with 500, `leyyo.core.handler.invalid-output`, `$.price: expected leyyo.core.Integer, got string` | **fails**: `src/areas/bikes/bikes.service.ts:18:44 - error TS2345: Argument of type 'string' is not assignable to parameter of type 'number'.` with the source line; `tsc` has emitted, and that `dist` started answers 201 with `"price":"Gravel"` | **passes**, `Successfully compiled: 15 files with swc`; the application answers 201 with `"price":"Gravel"`                                                          | **fails**: the same TS2345, `Found 1 type error(s) during compilation.`; SWC does not run, no `dist` | nvl-t974, nvl-t975, nvl-t976, nvl-t977 |
| `@Get` above the class, where a method was meant                                                                                             | **fails** at `leyyo extract`: `@Get cannot be used on a class (BikeController); allowed: method  file=src/areas/bike/bike.controller.ts:16`; no `dist` is left, or the one of the last good build                                                                                                                                                       | **fails**: `src/areas/bikes/bikes.controller.ts:9:1 - error TS1238: Unable to resolve signature of class decorator when called as an expression.`                                                                                                   | **passes**; the process stops at the import: `TypeError: Cannot read properties of undefined (reading 'value')` in `request-mapping.decorator.js`, no line of NestJS | **fails**: the same TS1238                                                                           | nvl-t978, nvl-t979                     |
| A misspelt name in the decorator that says what a field is: `@Field('leyyo.core.Intger')` on Leyyo, `@IsIntt()` of class-validator on NestJS | **fails** at `leyyo extract`: `@Field of NewBikeDto.price names a type no package defines: "leyyo.core.Intger"; did you mean leyyo.core.Integer?  file=src/areas/bike/new-bike.dto.ts:9`                                                                                                                                                                | **fails**: `src/areas/bikes/dto/create-bike.dto.ts:1:10 - error TS2724: '"class-validator"' has no exported member named 'IsIntt'. Did you mean 'IsInt'?`                                                                                           | **passes**; the process does not start: `SyntaxError: The requested module 'class-validator' does not provide an export named 'IsIntt'`                              | **fails**: the same TS2724                                                                           | nvl-t980                               |

Reading it:

- **The type error.** The Leyyo build, `nest build` on tsc and SWC with `--type-check` all stop
  it. `leyyo build` puts the last good `dist` back, or leaves none (nvl-t974); SWC with
  `--type-check` leaves none; `nest build` on tsc leaves a `dist` that starts and answers the
  wrong value, since tsc emits beside its errors (`noEmitOnError` is off in both scaffolds). The
  Leyyo application that `tsc` alone emits answers 500 on that route, because the runtime checks what a handler returns against its `@Output`
  (nvl-t974). It keeps the record all the same, so the list of that area is a 500 from then on
  (nvl-t974). SWC alone ships the error (nvl-t976).
- **The decorator on the wrong target.** Both builds fail with the file and the line. On NestJS
  the legacy decorators of TypeScript are typed by their target, so tsc and SWC with
  `--type-check` refuse it (nvl-t979). A standard decorator has one signature for every target,
  so tsc does not see it on Leyyo; since `@leyyo/cli` 2.0.178 `leyyo extract`, a step of the
  build, reads the targets of the decorators in the manifests of the dependencies and refuses it
  with the decorator, the class and what is allowed (nvl-t978). Before, the build passed and the
  process said it at the import (the message in full is in `../mistakes`, nvl-t107). SWC alone
  builds it, and the NestJS process then stops with a `TypeError` of a file of `@nestjs/common`
  (nvl-t979).
- **The misspelt name.** Both builds fail with the name meant. NestJS's validators are imported
  functions, so tsc fails with `Did you mean 'IsInt'?`. On Leyyo the built-in types of `@Field`
  are named in a string; since `@leyyo/cli` 2.0.178 `leyyo extract` refuses a name of a package's
  namespace that no package defines when it is within two edits of one that is, with the field,
  the file, the line and `did you mean leyyo.core.Integer?` (nvl-t980). A name with no near one
  is still left to the start, which resolves the type names of every mounted handler and fails
  before the server listens, with the near names it knows (`leyyo.core.handler.unknown-type`).
  The SWC build of NestJS passes and stops at the import with a `SyntaxError` of Node.js that does
  not offer the name. On `@leyyo/core` 2.0.167 the Leyyo application started and the first
  request of that route was a 500; until `@leyyo/cli` 2.0.178 the build passed and the start
  refused it.

## What silently breaks if a step is forgotten

| The step                              | Leyyo                                                                                                                                                                                                                                                                                                                                                                  | NestJS                                                                                                                                                                 |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The generated files (`leyyo extract`) | `npm run build` runs it, so the script cannot forget it. A build that calls the compiler alone (`tsc -p tsconfig.build.json`) after a `@Lazy()` controller was added passes, and the route is a 404, `leyyo.http.RouteNotFoundError`, with nothing in the log; `leyyo extract --check` fails: `leyyo.cli.extract.open`, `2 generated files are out of date` (nvl-t981) | no generated file: nothing to forget                                                                                                                                   |
| The type check                        | part of `npm run build` (`tsc`)                                                                                                                                                                                                                                                                                                                                        | part of `nest build` on tsc; on SWC it is the flag `--type-check` (or `typeCheck: true` in `nest-cli.json`), and without it the build passes with the error (nvl-t976) |
| The manifest (`leyyo-build manifest`) | the last step of `leyyo build`; no failed build leaves a `dist` without it (nvl-t974)                                                                                                                                                                                                                                                                                  | no such file                                                                                                                                                           |
| Registering what was written          | a controller nobody imports is a 404; `leyyo generate resource` adds the import itself (`../first-endpoint`, nvl-t509)                                                                                                                                                                                                                                                 | a module nobody imports is a 404; `nest generate resource` adds it itself, `--skip-import` does not (`../first-endpoint`, nvl-t510, nvl-t518)                          |
| A stale `dist` after a failed build   | none: the `dist` of the last good build comes back (nvl-t974)                                                                                                                                                                                                                                                                                                          | left by `nest build` on tsc (nvl-t975); not by SWC with `--type-check` (nvl-t977)                                                                                      |

## Where NestJS is ahead or equal

- **A decorator on the wrong target: equal** on tsc and on SWC with `--type-check`: both builds
  fail with the file and the line (nvl-t978, nvl-t979).
- **A misspelt name in a field decorator: equal** on tsc and on SWC with `--type-check`: both
  builds fail and offer the name meant (`Did you mean 'IsInt'?`, `did you mean
leyyo.core.Integer?`, nvl-t980).
- **A type error: equal** between the Leyyo build, `nest build` on tsc and SWC with
  `--type-check`: all three fail (nvl-t974, nvl-t975, nvl-t977). Leyyo and SWC with
  `--type-check` leave no broken `dist` behind (nvl-t974, nvl-t977).
- **A rebuild after one changed file: equal in what is reused.** No build of either scaffold
  reuses the work of the build before (nvl-t972); both can with a cache kept by hand (nvl-t973).
  In time each rebuild costs its cold build, so NestJS is ahead as below.
- **The steps of a build: NestJS is ahead.** Both are one command, `leyyo build` and `nest build`,
  but nothing is generated for `nest build`: a Leyyo build that calls the compiler alone, without
  `leyyo extract`, can lose a lazy route without a word (nvl-t981).
- **The code of an area: NestJS writes less**, 6 files and 96 lines against 9 files and 174
  (nvl-t969). 14 of Leyyo's lines are work the NestJS area does not do: the list is paged
  (`limit`, `offset`, `total`; the query file, its imports and the cut, 11 lines), where
  `findAll` answers every bike, and the three routes that may not find the bike declare their 404
  (`@Throws`, 3 lines). On the same work it is 160 lines against 96; the rest is the contract
  (recounted 2026-12-27, nvl-1062).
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

Where Leyyo is ahead: a failed build keeps the last good `dist`, where `nest build` on tsc leaves
one that answers the wrong value (nvl-t974, nvl-t975); and the SWC build without `--type-check`, the fast
one, lets all three mistakes through (nvl-t976, nvl-t979, nvl-t980), where the Leyyo build stops
two of them at `leyyo extract` (nvl-t978, nvl-t980). In
the times: the compiler step with the cache kept by hand, 0.38 s against 0.67 s and 0.64 s
against 1.11 s, a row that leaves out `leyyo extract` and the manifest (see "Reading the numbers").

## Findings against Leyyo

1. A build that runs `tsc` without `leyyo extract` mounts no route of a new `@Lazy()` controller, and
   neither the build nor the start says so (nvl-t981); `leyyo extract --check` does.
2. The emitted JavaScript is more than three times that of the NestJS application for the same
   routes (nvl-t971): 4.6 times in the measured run, 724 kB against 157 kB at 20 areas and
   7,193 kB against 1,563 kB at 200. The manifest, the summary and `llms.md` add most of the
   295 kB and 2,971 kB of other files.
3. `npm run build` of the scaffold takes 2 to 2.7 times `nest build` on tsc (2.15 s against
   1.07 s at 20 areas, 5.59 s against 2.04 s at 200) and 3.6 to 5.4 times SWC without a type
   check. `leyyo extract` and `leyyo-build manifest`, the two steps NestJS does not have, are 1.2 s
   of it at 20 areas and 3.1 s at 200.
4. `leyyo extract` with nothing changed takes as long as with its records deleted (0.80 s and 0.81 s
   at 20 areas, 1.88 s and 1.88 s at 200 on 2026-12-04; `--check` 2.19 s at 200 on 2026-12-27),
   and `leyyo extract --check` the same: it has no cache of
   what it read. It is paid by every build and every `npm run check`.

## Left as it is, on purpose

- **An area is a contract and a controller.** `leyyo generate resource` writes the routes twice:
  `<name>.api.ts` declares them with their inputs, outputs and errors and is what a client or
  another service imports (see the sdk topic), and the controller serves them. NestJS's
  controller is the only place of its routes, so it has no contract to share; that is the larger
  part of the 160 lines against 96.
- **More emitted JavaScript per area.** The DTOs and the contract are classes with decorators,
  which the build keeps; they are what the API document, the checks of the input and the client
  read at runtime.

## Not measured

- The watch modes (`leyyo extract --watch --run`, `nest start --watch`, with and without SWC):
  `../watch-loop`.
- The webpack and rspack builders of `nest build`: they bundle the application into one file,
  another output than the folders compared here.
- A monorepo build (`nest build --all`, `leyyo extract -w`), project references, and `tsc -b`.
- TypeScript 7 (the native compiler) on either side: the repository builds with 6.0.3.
- A cold file cache, a CI machine, a container with limits; Linux. The real run is macOS arm64.
- `npm run check` of `leyyo new` as a whole (lint, format and tests beside the type check) and the
  lint of `nest new` (oxlint): only the type check and `leyyo extract --check` are rows.
- `typeCheck: true` in `nest-cli.json` instead of the flag; the documentation gives both, the
  flag was run.
- A real application: the areas are generated and alike (see "What the numbers do not say").
- The second and third mistakes of the table through `npm run x:type` on NestJS, and `tsc
--noEmit` with the misspelt validator: the build rows were run.
