# Lazy loading

One application of Velo with five feature areas, written three times: rentals, billing, reports,
notifications and admin, each with a controller, a service and a package of its own that makes
its loading visible. The packages are the same real npm packages on every side, from the same
`node_modules`:

| Area          | Route                | Package (version) | What the service does                 |
| ------------- | -------------------- | ----------------- | ------------------------------------- |
| rentals       | `GET /rentals`       | luxon 3.7.2       | the return date in Izmir time         |
| billing       | `GET /billing`       | stripe 23.2.0     | an invoice line; no call to Stripe    |
| reports       | `GET /reports`       | pdfkit 0.21.0     | the monthly report as a PDF in memory |
| notifications | `GET /notifications` | nodemailer 10.6.1 | a reminder through the JSON transport |
| admin         | `GET /admin`         | exceljs 4.4.0     | the bikes as an xlsx file in memory   |

`GET /ping` answers on every side without touching an area. Part of todo nvl-9 of
leyyo/common-mono; the results table is also in the README of the repository.

| Row                        | Where                         | How the areas load                                                                                                                                                                                                                     |
| -------------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo, units               | `leyyo/`, `dist/main.js`      | the controllers are imported at start; each service is the entry of a unit (`defineUnit`), and the controller takes it through `lazyEntry<ReportsService>('velo.shop.ReportsService')`, whose `get()` loads the unit on its first call |
| NestJS, eager modules      | `nest/`, `dist/eager-main.js` | one module per area (controller and service), imported by the application module, as the documentation sets up feature modules                                                                                                         |
| NestJS, `LazyModuleLoader` | `nest/`, `dist/lazy-main.js`  | a lazily loaded module cannot register controllers, so the controllers sit in the application module and load their area's module with `LazyModuleLoader`, as the documentation shows                                                  |

## Run it

```sh
node workspaces/lazy/commands/lazy.cjs              # builds both applications, 10 runs per row
node workspaces/lazy/commands/lazy.cjs --runs 20    # more runs
node workspaces/lazy/commands/lazy.cjs --no-build   # measure the builds as they are
npm test -w @leyyo/nest-vs-leyyo-lazy               # nvl-t10 to nvl-t12: which packages are loaded
```

It prints a Markdown table and the raw numbers (every run) as JSON. It needs the Node.js of
`.nvmrc` (it refuses another major) and the root `npm install`.

## Method

1. **Built output.** Each application is built with its own `npm run build` (`tsc`; Leyyo adds its
   manifest) and started as `node dist/....js`; no tsx, no bundler.
2. **One module system.** What `nest new` 12.x generates: ES modules (`"type": "module"`,
   `module: nodenext`, `nest new` of `@nestjs/cli` 12.0.15 checked on 2026-11-27). Both sides use
   it. `nest new` also adds the `@nestjs/observe` instrument to `main.ts`; it is left out here, as
   it is optional and has nothing to do with the areas. Under the ES modules the CommonJS packages
   (pdfkit, nodemailer, exceljs) are loaded through Node's `require` as usual.
3. **Timing, nothing preloaded.** A fresh process per run, `NODE_ENV=production`. The clock starts
   right before the spawn and stops at the first 200 of `GET /ping` (polled every 2 ms, a refused
   connection retried, a new connection per request). Right after it, `GET /reports` is timed:
   the first request to an area, which pays for loading it on the lazy rows. Spawn to `/reports`
   is the sum, the cold start of a process whose first real request is a report. One start per
   row before the runs is not counted: it fills the file cache of the operating system.
4. **Modules and heap, `commands/measure.cjs` preloaded** (`--require`, `--expose-gc`), in a second
   set of fresh processes. It records every module through `module.registerHooks`, which sees
   `import`, `import()` and `require` alike, so every side is counted the same way. After the
   first 200 of `/ping` and again after the first `/reports`, it answers the module URLs and
   `heapUsed` after a full collection. Modules are `file:` URLs, split into the application's own
   files and those under `node_modules`; packages are the distinct folders under `node_modules`.
   Node's built-in modules are not in the counts.
5. **Rows alternate**, every run in another order, so a drift of the machine falls on all rows.

## Results (2026-11-27)

Node.js 26.13.0, macOS arm64, Apple M3 Max; ES modules (`"type": "module"`, `module: nodenext`);
`@leyyo/core` 2.0.105, `@leyyo/server` 2.0.39, `@leyyo/server-node` 2.0.11; `@nestjs/core` 12.6.3
on Express; 20 fresh processes per row for the timing and 20 more for the modules and the heap;
median (min–max), a single value when every run gave the same.

| Row                        | Modules at start (app + `node_modules`) | Packages at start | Area packages at start | Modules after `/reports` | Packages after | First 200 of `/ping` | First `/reports`    | Spawn to `/reports` | Heap at start | Heap after `/reports` |
| -------------------------- | --------------------------------------- | ----------------- | ---------------------- | ------------------------ | -------------- | -------------------- | ------------------- | ------------------- | ------------- | --------------------- |
| Leyyo, units               | 369 (13 + 356)                          | 29                | none                   | 421                      | 37             | 198 ms (191–259)     | 29.9 ms (28.6–34.7) | 228 ms (220–294)    | 16.3 MB       | 20.3 MB               |
| NestJS, eager modules      | 1,791 (13 + 1,778)                      | 213               | all five               | 1,793                    | 213            | 391 ms (361–544)     | 5.4 ms (4.9–7.4)    | 397 ms (366–549)    | 34.6 MB       | 35.0 MB               |
| NestJS, `LazyModuleLoader` | 849 (8 + 841)                           | 83                | none                   | 902                      | 91             | 237 ms (219–318)     | 30.2 ms (28.7–38.7) | 268 ms (248–353)    | 18.3 MB       | 22.3 MB               |

RSS at the first 200 of `/ping`: Leyyo 60 MB, NestJS eager 108 MB, NestJS lazy 63 MB (medians).

What the numbers say:

- **Lazy against eager:** loading the areas on demand is what matters. NestJS with eager modules
  loads all five packages at start: 1,791 modules, 213 packages, 391 ms to the first answer and
  34.6 MB of heap. Both lazy rows load none of them at start.
- **NestJS's `LazyModuleLoader` does the deferring as well as Leyyo's units.** Neither loads an area
  package at start; the first `/reports` adds PDFKit and its dependencies on both (52 modules and
  8 packages on Leyyo, 53 and 8 on NestJS, the extra one its module file), and costs the same, about
  30 ms. The heap grows by the same 4.0 MB on both.
- **Where Leyyo is ahead, it is the base, not the lazy loading:** 369 modules against 849 at start,
  198 ms against 237 ms to the first answer, 16.3 MB against 18.3 MB of heap. The difference is the
  framework under the areas (NestJS on Express and its dependencies), the same difference as in a
  hello world (`workspaces/footprint`).
- **What the lazy rows cost:** the first request to an area waits for its loading (about 30 ms
  against 5 ms on the eager row); every later request finds it loaded. In NestJS the areas'
  controllers must stay in the eager application module, since a lazily loaded module cannot
  register controllers, and each one writes the two `import()` paths and the `load` itself; in
  Leyyo the controller names the service once, `lazyEntry<ReportsService>('velo.shop.ReportsService')`
  at the top of its file (checked at start: an FQN that no unit lists fails the start), the handler
  is one line, `return (await reports.get()).monthly('2026-11');`, and the unit lists the import
  once.
- **Code size of the lazy wiring:** the five controllers and their units or modules, counted
  without blank lines and comments, are 115 lines on Leyyo (five controllers of 18, five units of 5)
  against 85 on the lazy NestJS row (five controllers of 13, five modules of 4); the entry files and
  NestJS's application module are not counted. The lazy call is shorter on Leyyo (two lines
  against five); the gap is the rest of each Leyyo controller: its imports (`@leyyo/core`,
  `@leyyo/common-http`, `@leyyo/security`, `@leyyo/server`, the namespace, the service's type) and
  its decorators (`@Fqn`, `@Public`, `@NoInput`, `@Output`).

## Not measured

- **Bundled output** (esbuild, webpack, `nest build --builder webpack`): a single file changes the
  module counts and, with code splitting turned off, takes the lazy areas into the start again.
- **Serverless platforms** (AWS Lambda, Azure Functions, Cloud Run): their cold start adds the
  sandbox, the runtime and the code download; only the part inside Node.js is measured here.
- **CommonJS output:** both sides are measured on the ES modules `nest new` 12 generates.
- **Other machines and Node.js versions:** one Apple M3 Max, Node.js 26; the file cache is warm.
- **Every area at once:** only the first request to one area (reports); the other four load the
  same way.
- **Throughput and latency under load** after the areas are loaded.
