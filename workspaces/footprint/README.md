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
2. **Install and build** each the same way: `npm install`, then its own `npm run build` (`leyyo gen`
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

## Results (2026-11-27)

Node.js 26.13.0, macOS arm64, Apple M3 Max; leyyo CLI 2.0.48 (cli-mono build; the global one was
2.0.25), `@nestjs/cli` 12.0.15; 10 cold starts each.

| Application                | Core version | Direct deps (prod + dev) | Packages, prod | Packages, all | `node_modules`, prod  | `node_modules`, all     | First 200, median (min–max) | RSS at first 200 |
| -------------------------- | ------------ | ------------------------ | -------------- | ------------- | --------------------- | ----------------------- | --------------------------- | ---------------- |
| Leyyo (`leyyo new`)        | 2.0.106      | 5 + 16                   | 78             | 197           | 69.9 MB (2,229 files) | 163.5 MB (7,064 files)  | 196 ms (194–198)            | 95 MB            |
| NestJS (`nest new`)        | 12.6.3       | 6 + 16                   | 99             | 337           | 11.1 MB (4,389 files) | 140.0 MB (10,253 files) | 233 ms (228–240)            | 99 MB            |
| Leyyo, without the leak \* | 2.0.106      | 5 + 16                   | 29             | –             | 7.5 MB (1,332 files)  | –                       | –                           | –                |

\* `@leyyo/server` 2.0.40 declares `vitest` `^5.0.0` as an optional peer dependency (for its
`testing/suite` exports). The generated application has `vitest` as a dev dependency, so npm marks
`vitest` and everything under it `devOptional`, and `npm ci --omit=dev` keeps them: vite,
rolldown with its native binding (18 MB), esbuild (10 MB), lightningcss (8 MB), terser,
`@types/node` and the rest, about 62 MB and 49 packages of test tooling in the production install.
The last row is the same production folder installed with `--omit=dev --omit=optional`, which
drops them; the application still starts and answers. It shows what Leyyo's runtime weighs once
the peer is gone from `@leyyo/server` (or its test suites move to a package of their own).

What the numbers say:

- **Time to the first answer:** Leyyo answers about 37 ms (16 %) sooner, with a tight spread
  (194–198 ms against 228–240 ms). Leyyo's own log puts its lifecycle start (config, routes,
  providers) at about 32 ms of it; the rest is Node.js starting and loading the modules.
- **Packages:** Leyyo installs 197 packages in all against NestJS's 337, and 29 at runtime against
  99 once the leak is fixed (78 today).
- **Size:** in all (with the dev tooling) Leyyo is the larger, 163.5 MB against 140.0 MB: its
  template brings ESLint, Vitest 5, tsx and esbuild, NestJS's oxlint and Vitest 4. At runtime
  Leyyo is 7.5 MB against 11.1 MB without the leak, 69.9 MB with it.
- **Memory** at the first answer is about the same, 95 MB against 99 MB.
