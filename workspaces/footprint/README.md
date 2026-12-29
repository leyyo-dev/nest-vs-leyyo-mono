# Footprint

What a new application weighs before anyone writes a line of it: a fresh `leyyo new` application
next to a fresh `nest new` hello world, both as their generators make them, nothing added.
Measured: the size of `node_modules`, the number of packages (direct and in total) and the time
from the process start to the first 200 answer. Part of the benchmark against NestJS (common-78
of leyyo/common-mono); the short table is in `common-mono/docs/benchmark.md`.

This folder is not an npm workspace on purpose: in the monorepo, npm would hoist both
applications' packages into the root `node_modules` and the sizes would mean nothing. The script
generates both applications in a temporary folder outside the repository instead.

## Run it

```sh
node workspaces/footprint/commands/footprint.cjs            # 10 cold starts each
node workspaces/footprint/commands/footprint.cjs --runs 20  # more starts
node workspaces/footprint/commands/footprint.cjs --keep     # keep the generated applications
node workspaces/footprint/commands/footprint.cjs --dir /tmp/fp  # generate into a given folder
```

It prints a Markdown table and the raw numbers (every start) as JSON. It needs the Node.js of
`.nvmrc` (it refuses another major), the Leyyo registry for the `@leyyo` packages (`@leyyo:registry`
in `~/.npmrc`) and npmjs for the rest. Nothing of the repository is changed.

## Method

1. **Generate.** Leyyo: `leyyo new hello-leyyo --no-git` of the global `@leyyo/cli-runner`, or of
   the build in `../cli-mono/workspaces/runner` when that is newer; the generated application takes
   the newest `@leyyo` packages of the Leyyo registry. NestJS: `npx @nestjs/cli@12 new hello-nest
--package-manager npm --skip-git --skip-install`, the newest 12.x of the CLI and the defaults of
   `nest new` (it adds `@nestjs/observe` and its instrument since 12.x; kept, as generated).
2. **Install and build** each the same way: `npm install`, then its own `npm run build` (`leyyo extract`
   and `tsc` with the manifest for Leyyo, `nest build` for NestJS).
3. **Production copy.** `package.json`, `package-lock.json` and `dist/` go into a folder of their
   own and get `npm ci --omit=dev`: the runtime install of a production image.
4. **Count.** Direct dependencies from `package.json` (`dependencies` + `devDependencies`); the
   packages are the folders with a `package.json` directly under a `node_modules` (nested ones
   included), on disk, so platform packages npm did not install are not counted; sizes are the
   apparent size of every file (not disk blocks), with the file count.
5. **Cold starts.** `node dist/main.js` in the production folder with `NODE_ENV=production` and a
   fresh `PORT`, 10 times per application (`--runs`), the two alternating. The clock starts right before the
   spawn and stops at the first 200; the route is polled every 2 ms, a refused connection is
   retried. Each application is asked on its own hello route: `GET /` for NestJS, `GET /hello` for
   Leyyo (its `GET /` is a 404 by design). RSS is read at the first 200, then the process is killed.
   "Cold" is a new process every time; the operating system's file cache is warm after the first
   start of each.

## Results (2026-12-29)

Node.js 24.22.1, macOS arm64, Apple M3 Max; leyyo CLI 2.0.124 from the cli-mono build, `@nestjs/cli`
12.1.0; both applications generated and installed fresh, 20 cold starts each, alternating, 16:34
local time. The load average was 2.4 before the run (6.92 over the five minutes before) and 3.07
after it.

| Application         | Core version | Direct deps (prod + dev) | Packages, prod | Packages, all | `node_modules`, prod  | `node_modules`, all     | First 200, median (min–max) | RSS at first 200 |
| ------------------- | ------------ | ------------------------ | -------------- | ------------- | --------------------- | ----------------------- | --------------------------- | ---------------- |
| Leyyo (`leyyo new`) | 2.0.325      | 6 + 15                   | 34             | 303           | 9.0 MB (1,288 files)  | 176.5 MB (11,649 files) | 140 ms (136–155)            | 110 MB           |
| NestJS (`nest new`) | 12.8.0       | 6 + 16                   | 101            | 353           | 11.4 MB (4,438 files) | 147.7 MB (10,740 files) | 191 ms (185–226)            | 109 MB           |

What the numbers say:

- **Time to the first answer: Leyyo is ahead**, 140 against 191 ms, 51 ms (27%) sooner, the ranges apart
  (136–155 against 185–226 ms). The NestJS application also loads the `@nestjs/observe` instrument
  that `nest new` adds; there is no figure without it. On 2026-12-27, at a load of 1.58, it was 122
  against 180 ms.
- **Size at run time: Leyyo is ahead**, 9.0 against 11.4 MB, 2.4 MB (21%) less.
- **Size with the dev tooling: NestJS is ahead**, 147.7 against 176.5 MB, 29 MB less (22 MB on 2026-12-27).
  Vite 8 with rolldown (22.7 MB) is on both sides. Leyyo's own share is the build: `@leyyo/build` and
  `@leyyo/cli-runner` bring `@leyyo/cli-manifest` and ts-morph (12.5 MB), and esbuild (10.4 MB) and tsx
  come for the bundle and `npm run dev` (counted on 2026-12-27; what the 7 MB more since then are was
  not counted).
- **Packages: Leyyo installs fewer**, 34 against 101 at run time and 303 against 353 in all. Its files at
  run time are 1,288 against 4,438.
- **Memory at the first answer: equal**, 110 against 109 MB. The figure moves with what else the machine
  does and changed sides between runs (see below).

**An earlier run of the same day** (12:24, 10 starts each, a load of 3.5) had `@leyyo/core` 2.0.324, which
was published without its bundling step by mistake: 281 JavaScript files where 2.0.323 and 2.0.325 hold 15. Leyyo's first 200 came after 195 ms (179–214) and its production install was 12.4 MB (1,820
files); NestJS 12.7.6 took 209 ms (194–222) and 11.4 MB. The machine was busier too, so the difference
between the two runs is not the cost of the missing step alone.

## Earlier runs

| Run        | Application | Core version | Packages, prod | Packages, all | `node_modules`, prod  | `node_modules`, all     | First 200, median (min–max) | RSS at first 200 |
| ---------- | ----------- | ------------ | -------------- | ------------- | --------------------- | ----------------------- | --------------------------- | ---------------- |
| 2026-11-30 | Leyyo       | 2.0.136      | 29             | 197           | 7.3 MB (981 files)    | 164.5 MB (6,743 files)  | 148 ms (146–203)            | 116 MB           |
| 2026-11-30 | NestJS      | 12.6.3       | 99             | 337           | 11.1 MB (4,389 files) | 140.3 MB (10,253 files) | 209 ms (203–214)            | 118 MB           |
| 2026-12-27 | Leyyo       | 2.0.317      | 31             | 262           | 11.2 MB (1,235 files) | 169.7 MB (9,600 files)  | -                           | -                |
| 2026-12-27 | NestJS      | 12.7.6       | 99             | 351           | 11.3 MB (4,396 files) | 147.4 MB (10,698 files) | -                           | -                |
| 2026-12-27 | Leyyo       | 2.0.319      | -              | -             | 8.9 MB (1,235 files)  | -                       | 122 ms (121–126)            | 105 MB           |
| 2026-12-27 | NestJS      | 12.7.6       | -              | -             | 11.3 MB (4,396 files) | -                       | 180 ms (176–184)            | 109 MB           |

- **2026-11-30:** Node.js 26.12.1, leyyo CLI 2.0.64, `@nestjs/cli` 12.0.15, 10 cold starts each. The
  203 ms at the top of Leyyo's range is the first start of the run, before the operating system had
  the files in its cache; the nine after it are 146 to 149 ms. Of the 148 ms, Node.js itself was about
  25 ms (`node -e ""`) and the import of the core about 25 ms.
- **2026-12-27, sizes** (Node.js 24.22.1; `leyyo new` of `@leyyo/create` 2.0.125, `nest new` of
  `@nestjs/cli` 12.1.0): only the installs, the machine was busy (a load of 3 to 6). Of the core's
  7.0 MB, 3.2 MB were its source maps, which carry the sources, so the `where` of an error is a line
  of the source (`src` is not shipped), and 1.5 MB its declarations.
- **2026-12-27, times**, from 16:51 at a load average of 1.58: the applications were generated and
  installed first (`--keep`), then started 20 times each with nothing else running (`--dir <folder>
--reuse`, which times what a kept run left there, so the registry can be off). `@leyyo/core` 2.0.319
  was 4.6 MB, its source maps 0.9 MB of it.
- **2026-11-28**, core 2.0.131, 5 cold starts on a busy machine: Leyyo's first 200 came after 181 ms
  (172–261) and its production install was 8.1 MB (1,398 files); NestJS's after 203 ms (197–213). RSS
  130 against 116 MB, and 95 against 99 MB on 2026-11-27.

Since 2.0.135 `@leyyo/core` shipped as bundled ES modules (a file per `exports` entry, the worker and
their shared chunks, instead of a file per source file): its import went from 63 ms to 25 ms, and the
production install lost 417 files. 2.0.324 was the one version that did not (see "Results").

Until 2026-11-28 `@leyyo/server` declared `vitest` as an optional peer dependency for its shared
test suites; the generated application has `vitest` as a dev dependency, so npm marked `vitest` and
its tree `devOptional` and `npm ci --omit=dev` kept about 62 MB and 49 packages of test tooling
(78 packages, 69.9 MB on 2026-11-27). The suites now live in `@leyyo/server-testing` (one
`-testing` package per monorepo), and no production package declares `vitest`.

Until 2026-12-26 `figlet` (21 MB, 330 fonts), which `@leyyo/cli` installed for the README banner of a
monorepo, was in Leyyo's install with the dev tooling. Since `@leyyo/cli` 2.0.181 (`@leyyo/create`
2.0.123, nvl-1063) the banner's engine and its one font are bundled into the CLI (64 KB). Measured by
hand that day (`du -sk node_modules` of a fresh `npm create @leyyo velo`, not by this suite): 205 MB on
create 2.0.122, 184 MB on 2.0.123; `nest new` 178 MB in the first-endpoint run of the same day.
