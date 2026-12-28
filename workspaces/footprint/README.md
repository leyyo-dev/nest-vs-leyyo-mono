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
   fresh `PORT`, 10 times per application, the two alternating. The clock starts right before the
   spawn and stops at the first 200; the route is polled every 2 ms, a refused connection is
   retried. Each application is asked on its own hello route: `GET /` for NestJS, `GET /hello` for
   Leyyo (its `GET /` is a 404 by design). RSS is read at the first 200, then the process is killed.
   "Cold" is a new process every time; the operating system's file cache is warm after the first
   start of each.

## Results (2026-11-30)

Node.js 26.12.1, macOS arm64, Apple M3 Max; leyyo CLI 2.0.64 from the cli-mono build, `@nestjs/cli`
12.0.15; 10 cold starts each.

| Application         | Core version | Direct deps (prod + dev) | Packages, prod | Packages, all | `node_modules`, prod  | `node_modules`, all     | First 200, median (min–max) | RSS at first 200 |
| ------------------- | ------------ | ------------------------ | -------------- | ------------- | --------------------- | ----------------------- | --------------------------- | ---------------- |
| Leyyo (`leyyo new`) | 2.0.136      | 5 + 16                   | 29             | 197           | 7.3 MB (981 files)    | 164.5 MB (6,743 files)  | 148 ms (146–203)            | 116 MB           |
| NestJS (`nest new`) | 12.6.3       | 6 + 16                   | 99             | 337           | 11.1 MB (4,389 files) | 140.3 MB (10,253 files) | 209 ms (203–214)            | 118 MB           |

Sizes again on 2026-12-27 (Node.js 24.22.1, the same machine; `leyyo new` of `@leyyo/create` 2.0.125
with `@leyyo/core` 2.0.317, `nest new` of `@nestjs/cli` 12.1.0 with `@nestjs/core` 12.7.6). Only the
installs: the machine was busy (a load of 3 to 6), so the timing columns were measured later the
same day (below).

| Application         | Direct deps (prod + dev) | Packages, prod | Packages, all | `node_modules`, prod  | `node_modules`, all     |
| ------------------- | ------------------------ | -------------- | ------------- | --------------------- | ----------------------- |
| Leyyo (`leyyo new`) | 6 + 16                   | 31             | 262           | 11.2 MB (1,235 files) | 169.7 MB (9,600 files)  |
| NestJS (`nest new`) | 6 + 16                   | 99             | 351           | 11.3 MB (4,396 files) | 147.4 MB (10,698 files) |

- **At runtime the two are equal in size**, 11.2 against 11.3 MB. Leyyo's grew from 7.3 MB: the core is
  7.0 MB, of which 3.2 MB are its source maps (they carry the sources, so the `where` of an error
  is a line of the source; `src` is not shipped) and 1.5 MB its declarations.
- **With the dev tooling Leyyo is 22 MB larger.** Vite 8 with rolldown (22.7 MB) is on both sides.
  Leyyo's own share is the build: `@leyyo/build` and `@leyyo/cli-runner` bring `@leyyo/cli-manifest`
  and ts-morph (12.5 MB), and esbuild (10.4 MB) and tsx come for the bundle and `npm run dev`.

Timed again on 2026-12-27 from 16:51 at a load average of 1.58: the applications were generated
and installed first (`--keep`, `@leyyo/core` 2.0.319), then started 20 times each with nothing else
running (`--dir <folder> --reuse`, which times what a kept run left there, so the registry can be
off).

| Application         | Core version | `node_modules`, prod  | First 200, median (min–max) | RSS at first 200 |
| ------------------- | ------------ | --------------------- | --------------------------- | ---------------- |
| Leyyo (`leyyo new`) | 2.0.319      | 8.9 MB (1,235 files)  | 122 ms (121–126)            | 105 MB           |
| NestJS (`nest new`) | 12.7.6       | 11.3 MB (4,396 files) | 180 ms (176–184)            | 109 MB           |

Leyyo answers 58 ms (32 %) sooner; the ranges don't overlap. The RSS is 4 MB lower. The production
install is 8.9 MB: `@leyyo/core` 2.0.319 is 4.6 MB, its source maps 0.9 MB of it.

Since 2.0.135 `@leyyo/core` ships as bundled ES modules (a file per `exports` entry, the worker and
their shared chunks, instead of a file per source file): its import went from 63 ms to 25 ms, and
the production install lost 417 files. On 2026-11-28, with core 2.0.131 and 5 cold starts on a busy
machine, Leyyo's first 200 came after 181 ms (172–261) and its production install was 8.1 MB
(1,398 files); NestJS's after 203 ms (197–213).

Until 2026-11-28 `@leyyo/server` declared `vitest` as an optional peer dependency for its shared
test suites; the generated application has `vitest` as a dev dependency, so npm marked `vitest` and
its tree `devOptional` and `npm ci --omit=dev` kept about 62 MB and 49 packages of test tooling
(78 packages, 69.9 MB on 2026-11-27). The suites now live in `@leyyo/server-testing` (one
`-testing` package per monorepo), and no production package declares `vitest`.

What the numbers say:

- **Time to the first answer:** Leyyo answers about 61 ms (29 %) sooner at the median. Of its
  148 ms, Node.js itself is about 25 ms (`node -e ""`) and the import of the core about 25 ms; the
  rest is the other packages, the lifecycle start (config, routes, providers) and the first
  request. The 203 ms at the top of Leyyo's range is the first start of the run, before the
  operating system had the files in its cache; the nine after it are 146 to 149 ms.
- **Packages:** Leyyo installs 197 packages in all against NestJS's 337, and 29 at runtime against 99.
- **Size:** in all (with the dev tooling) Leyyo is the larger, 164.5 MB against 140.3 MB: its
  template brings ESLint, Vitest 5, tsx and esbuild, NestJS's oxlint and Vitest 4. At runtime
  Leyyo is 7.3 MB against 11.1 MB.
  Most of that gap was not tooling but `figlet` (21 MB, 330 fonts), which `@leyyo/cli` installed
  for the README banner of a monorepo. Since `@leyyo/cli` 2.0.181 (`@leyyo/create` 2.0.123,
  2026-12-26, nvl-1063) the banner's engine and its one font are bundled into the CLI (64 KB) and
  figlet is no longer installed. Measured by hand that day (`du -sk node_modules` of a fresh
  `npm create @leyyo velo`, not by this suite): 205 MB on create 2.0.122, 184 MB on 2.0.123;
  `nest new` 178 MB in the first-endpoint run of the same day.
- **Memory** at the first answer: 116 MB against 118 MB in this run, 130 MB against 116 MB on
  2026-11-28, 95 MB against 99 MB on 2026-11-27; it moves with what else the machine does, so
  rerun on a quiet machine before quoting it.
