# Lazy loading

One application of Velo with five feature areas, written five ways: rentals, billing, reports,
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

| Row                          | Where                          | How the areas load                                                                                                                                                                                                                                                                                                   |
| ---------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo, eager controllers     | `leyyo/`, `dist/eager-main.js` | the five controllers (`src/eager/`) are imported at start, each injecting its service, as a team writes it without lazy loading; served under `/eager/...`                                                                                                                                                           |
| Leyyo, `@Lazy()` controllers | `leyyo/`, `dist/main.js`       | each controller (`src/records/`) is marked `@Lazy()` and injects its service; `leyyo gen` writes its routes into `src/leyyo.lazy.gen.ts`, which `main.ts` imports first; the server mounts the routes from there and imports the controller's file (with its service and package) on its first request (common-1475) |
| Leyyo, units (`lazyEntry`)   | `leyyo/`, `dist/units-main.js` | the controllers are imported at start; each service is the entry of a unit (`defineUnit`), and the controller takes it through `lazyEntry<ReportsService>('velo.shop.ReportsService')` (common-1462), whose `get()` loads the unit on its first call; served under `/units/...`                                      |
| NestJS, eager modules        | `nest/`, `dist/eager-main.js`  | one module per area (controller and service), imported by the application module, as the documentation sets up feature modules                                                                                                                                                                                       |
| NestJS, `LazyModuleLoader`   | `nest/`, `dist/lazy-main.js`   | a lazily loaded module cannot register controllers, so the controllers sit in the application module and load their area's module with `LazyModuleLoader`, as the documentation shows                                                                                                                                |

The three Leyyo rows are one package. `leyyo gen` reads a package as one application, so a lazy
controller and another controller on the same route are reported as a conflict
(`GET /reports is served by both ...`) and fail the generation, although the rows never run in
one process; the eager and the unit rows are therefore served under `/eager` and `/units`. A
prefix of the path changes nothing that is measured.

Each row is also bundled into one file with esbuild (`dist-bundle/<entry>.mjs`, the rows marked
"bundled"); see "Bundled" below.

## Run it

```sh
node workspaces/lazy/commands/lazy.cjs              # builds and bundles, 20 runs per row and pass
node workspaces/lazy/commands/lazy.cjs --runs 10    # fewer runs
node workspaces/lazy/commands/lazy.cjs --no-build   # measure the builds as they are
node workspaces/lazy/commands/lazy.cjs --no-bundle  # leave the bundled rows out
npm test -w @leyyo/nest-vs-leyyo-lazy               # nvl-t10 to nvl-t12, nvl-t79, nvl-t80
```

It prints the tables and writes every run to `results/lazy-<date>.json` (kept in the repository:
`results/lazy-2026-12-02.json` holds the runs below). It needs the Node.js of `.nvmrc` (it
refuses another major) and the root `npm install`.

## Method

1. **Built output.** Each application is built with its own `npm run build` (`tsc`; Leyyo runs
   `leyyo gen` first and adds its manifest) and started as `node dist/....js`; no tsx.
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
4. **Modules, heap and RSS, `commands/measure.cjs` preloaded** (`--require`), in a second set of
   fresh processes. It records every module through `module.registerHooks`, which sees `import`,
   `import()` and `require` alike, so every side is counted the same way. After the first 200 of
   `/ping` and again after the first `/reports`, it answers the module URLs, `heapUsed` after a
   full collection and the RSS. Modules are `file:` URLs, split into the application's own files
   and those under `node_modules`; packages are the distinct folders under `node_modules`. Node's
   built-in modules are not in the counts. Since 2026-12-02 the collection is reached through
   V8 (`v8.setFlagsFromString('--expose-gc')`) instead of the `--expose-gc` flag, which a worker
   started with the options of its process refuses (see `workspaces/lazy-curve`); the heap is the
   same.
5. **Rows alternate**, every run in another order, so a drift of the machine falls on all rows.
6. **Like with like.** The headline tables put eager against eager and lazy against lazy, never a
   lazy row against an eager one. Each difference is (Nest − Leyyo) / Nest of the medians:
   positive when Leyyo is lower (fewer modules, less memory, less time), negative when NestJS is;
   in brackets the lowest and highest value the two min–max ranges allow. Where the min–max ranges
   overlap, the result is "equal", whatever the medians say (`commands/stats.cjs`).
7. **Bundled.** `commands/stats.cjs` bundles each built entry with esbuild into one ES module
   (`bundle`, `platform: node`, `keepNames`, a `createRequire` banner for the CommonJS packages)
   and copies the data files the packages read beside themselves: `data.trie` of
   unicode-properties and the `data/` and `standard-fonts/` folders of pdfkit, without which
   `/reports` fails on both sides. NestJS's optional packages, which it `require`s in a `try` or
   imports only when installed (`@grpc/grpc-js`, `ioredis`, `amqplib`, `mqtt`, ... eight in all),
   are left external, or the bundle does not build. Leyyo needs `keepNames`: without it esbuild
   renames a class that shares its name with another (`ReportsController2`), the FQN taken from
   the class name no longer matches its record, and the lazy load fails with
   `leyyo.core.unit.entry-missing`; NestJS runs without it. No code splitting: the areas are in
   the one file, wrapped by esbuild so that they run on their first import, but read and parsed at
   start. The module counts of a bundle say nothing (one file) and are left out.

## Results (2026-12-02)

Node.js 26.12.1, macOS arm64, Apple M3 Max; ES modules (`"type": "module"`, `module: nodenext`);
`@leyyo/core` 2.0.140, `@leyyo/server` 2.0.56, `@leyyo/server-node` 2.0.19; `@nestjs/core` 12.6.3
on Express; esbuild 0.28.2; 20 fresh processes per row for the timing and 20 more for the modules,
the heap and the RSS; median (min–max), a single value when every run gave the same. Every run:
`results/lazy-2026-12-02.json`.

| Row                          | Modules at start (app + `node_modules`) | Packages at start | Area packages at start | Modules after `/reports` | First 200 of `/ping` | First `/reports`    | Spawn to `/reports` | Heap at start | Heap after `/reports` | RSS at start     | RSS after `/reports` |
| ---------------------------- | --------------------------------------- | ----------------- | ---------------------- | ------------------------ | -------------------- | ------------------- | ------------------- | ------------- | --------------------- | ---------------- | -------------------- |
| Leyyo, eager controllers     | 1,125 (13 + 1,112)                      | 155               | all five               | 1,127                    | 336 ms (300–446)     | 5.5 ms (4.9–6.4)    | 341 ms (305–452)    | 32.5 MB       | 32.9 MB               | 163 MB (160–164) | 163 MB (160–165)     |
| Leyyo, `@Lazy()` controllers | 137 (4 + 133)                           | 8                 | none                   | 190                      | 151 ms (140–210)     | 35.3 ms (32.8–76.7) | 187 ms (173–268)    | 15.8 MB       | 19.9 MB               | 118 MB (117–120) | 127 MB (125–129)     |
| Leyyo, units (`lazyEntry`)   | 146 (13 + 133)                          | 8                 | none                   | 198                      | 157 ms (145–673)     | 33.8 ms (30.9–76.3) | 191 ms (176–749)    | 16.0 MB       | 20.0 MB               | 118 MB (115–121) | 126 MB (123–129)     |
| NestJS, eager modules        | 1,791 (13 + 1,778)                      | 213               | all five               | 1,793                    | 396 ms (343–734)     | 6.6 ms (4.9–9.2)    | 403 ms (350–742)    | 34.8 MB       | 35.2 MB               | 163 MB (160–166) | 164 MB (160–166)     |
| NestJS, `LazyModuleLoader`   | 849 (8 + 841)                           | 83                | none                   | 902                      | 224 ms (199–336)     | 32.3 ms (28.3–45.7) | 257 ms (228–372)    | 18.6 MB       | 22.6 MB (22.5–22.6)   | 120 MB (119–123) | 129 MB (127–132)     |

Bundled into one file each (esbuild; the module counts say nothing there and are left out):

| Row                          | First 200 of `/ping` | First `/reports`    | Spawn to `/reports` | Heap at start       | Heap after `/reports` | RSS at start     | RSS after `/reports` |
| ---------------------------- | -------------------- | ------------------- | ------------------- | ------------------- | --------------------- | ---------------- | -------------------- |
| Leyyo, eager controllers     | 205 ms (194–276)     | 5.8 ms (5.2–7.5)    | 211 ms (199–282)    | 22.8 MB             | 23.2 MB               | 158 MB (153–161) | 159 MB (154–161)     |
| Leyyo, `@Lazy()` controllers | 171 ms (162–342)     | 20.2 ms (19.4–29.0) | 190 ms (182–367)    | 16.0 MB             | 18.4 MB               | 140 MB (132–144) | 146 MB (139–151)     |
| Leyyo, units (`lazyEntry`)   | 168 ms (160–208)     | 19.4 ms (17.7–23.9) | 187 ms (178–231)    | 15.9 MB (15.9–16.0) | 18.2 MB               | 138 MB (135–145) | 144 MB (141–151)     |
| NestJS, eager modules        | 220 ms (205–344)     | 5.7 ms (5.0–13.6)   | 226 ms (210–352)    | 26.0 MB             | 26.4 MB               | 165 MB (162–169) | 166 MB (163–170)     |
| NestJS, `LazyModuleLoader`   | 181 ms (174–288)     | 17.9 ms (16.7–27.6) | 198 ms (191–307)    | 19.1 MB             | 21.4 MB               | 148 MB (144–149) | 156 MB (153–158)     |

### Like with like

(Nest − Leyyo) / Nest of the medians, positive when Leyyo is lower; in brackets the range the
min–max values allow; "equal" where the min–max ranges overlap.

| Measure                  | Eager: Leyyo / NestJS            | Eager                    | Lazy: `@Lazy()` / `LazyModuleLoader`   | Lazy                     | Lazy: units / `LazyModuleLoader`       | Lazy                      |
| ------------------------ | -------------------------------- | ------------------------ | -------------------------------------- | ------------------------ | -------------------------------------- | ------------------------- |
| Modules at start         | 1,125 / 1,791                    | +37%                     | 137 / 849                              | +84%                     | 146 / 849                              | +83%                      |
| Modules after `/reports` | 1,127 / 1,793                    | +37%                     | 190 / 902                              | +79%                     | 198 / 902                              | +78%                      |
| First 200 of `/ping`     | 336 (300–446) / 396 (343–734) ms | equal (+15%, −30 to +59) | 151 (140–210) / 224 (199–336) ms       | equal (+33%, −5 to +58)  | 157 (145–673) / 224 (199–336) ms       | equal (+30%, −237 to +57) |
| First `/reports`         | 5.5 (4.9–6.4) / 6.6 (4.9–9.2) ms | equal (+16%, −30 to +47) | 35.3 (32.8–76.7) / 32.3 (28.3–45.7) ms | equal (−9%, −171 to +28) | 33.8 (30.9–76.3) / 32.3 (28.3–45.7) ms | equal (−5%, −169 to +32)  |
| Spawn to `/reports`      | 341 / 403 ms                     | equal (+15%, −29 to +59) | 187 / 257 ms                           | equal (+27%, −17 to +53) | 191 / 257 ms                           | equal (+26%, −229 to +53) |
| Heap at start            | 32.5 / 34.8 MB                   | +7%                      | 15.8 / 18.6 MB                         | +15%                     | 16.0 / 18.6 MB                         | +14%                      |
| Heap after `/reports`    | 32.9 / 35.2 MB                   | +7%                      | 19.9 / 22.6 MB                         | +12%                     | 20.0 / 22.6 MB                         | +11% (+11 to +12)         |
| RSS at start             | 163 / 163 MB                     | equal (+0%, −3 to +3)    | 118 / 120 MB                           | equal (+2%, −1 to +5)    | 118 / 120 MB                           | equal (+2%, −2 to +6)     |
| RSS after `/reports`     | 163 / 164 MB                     | equal (+0%, −3 to +4)    | 127 / 129 MB                           | equal (+2%, −1 to +5)    | 126 / 129 MB                           | equal (+3%, −2 to +7)     |

Bundled:

| Measure               | Eager: Leyyo / NestJS | Eager                   | Lazy: `@Lazy()` / `LazyModuleLoader` | Lazy                     | Lazy: units / `LazyModuleLoader` | Lazy                    |
| --------------------- | --------------------- | ----------------------- | ------------------------------------ | ------------------------ | -------------------------------- | ----------------------- |
| First 200 of `/ping`  | 205 / 220 ms          | equal (+7%, −34 to +44) | 171 / 181 ms                         | equal (+6%, −96 to +44)  | 168 / 181 ms                     | equal (+7%, −19 to +44) |
| First `/reports`      | 5.8 / 5.7 ms          | equal (−3%, −51 to +62) | 20.2 / 17.9 ms                       | equal (−13%, −74 to +30) | 19.4 / 17.9 ms                   | equal (−8%, −43 to +36) |
| Spawn to `/reports`   | 211 / 226 ms          | equal (+6%, −34 to +43) | 190 / 198 ms                         | equal (+4%, −92 to +41)  | 187 / 198 ms                     | equal (+6%, −21 to +42) |
| Heap at start         | 22.8 / 26.0 MB        | +12%                    | 16.0 / 19.1 MB                       | +16%                     | 15.9 / 19.1 MB                   | +16% (+16 to +17)       |
| Heap after `/reports` | 23.2 / 26.4 MB        | +12%                    | 18.4 / 21.4 MB                       | +14%                     | 18.2 / 21.4 MB                   | +15%                    |
| RSS at start          | 158 / 165 MB          | +4% (+1 to +9)          | 140 / 148 MB                         | equal (+6%, −0 to +12)   | 138 / 148 MB                     | equal (+7%, −1 to +9)   |
| RSS after `/reports`  | 159 / 166 MB          | +4% (+1 to +9)          | 146 / 156 MB                         | +7% (+2 to +12)          | 144 / 156 MB                     | +8% (+1 to +11)         |

### What the numbers say

- **Every time is "equal" by the rule.** The medians favour Leyyo at start (151 against 224 ms
  lazy, 336 against 396 ms eager), but one slow run on either side (673 ms on the unit row,
  734 ms on the eager NestJS row) makes the min–max ranges overlap. The first `/reports` is equal
  on every pair and its median is lower on NestJS's lazy row (32.3 against 35.3 and 33.8 ms;
  bundled 17.9 against 20.2 and 19.4 ms). Bundled, the eager first `/reports` is 5.7 ms on NestJS
  against 5.8 ms on Leyyo.
- **RSS is equal** at start and after the first report on the plain builds, lazy and eager; it is
  4–8% lower on Leyyo in the bundles, except at the start of the bundled lazy rows (equal).
- **Where Leyyo is lower beyond the spread: modules and heap.** Lazy: 137 modules against 849 at
  start (+84%), 15.8 against 18.6 MB of heap (+15%). Eager: 1,125 against 1,791 modules (+37%),
  32.5 against 34.8 MB (+7%). As on 2026-11-27, this is the framework under the areas (NestJS on
  Express and its dependencies, see `workspaces/footprint`), not the lazy loading: both lazy rows
  keep every area package out of the start, and the first `/reports` adds PDFKit on both (53
  modules on Leyyo's `@Lazy()` row, 53 on NestJS's) and about 4 MB of heap.
- **Lazy against eager on one side** (not a headline, the size of what deferring saves): Leyyo
  988 modules and 16.7 MB less at start with `@Lazy()`, 185 ms faster to the first 200 (median);
  NestJS 942 modules, 16.2 MB and 172 ms.
- **Bundling** closes most of the start-time gap between the frameworks: one file, no module
  resolution. Leyyo's eager start goes from 336 to 205 ms, NestJS's from 396 to 220 ms; the lazy
  rows gain little (151 to 171 ms on Leyyo, slower; 224 to 181 ms on NestJS), since esbuild puts
  the areas into the file, read at start, and the first `/reports` gets cheaper (about 20 ms
  instead of 33). The heap is the same or lower bundled; the RSS higher on the lazy rows (the
  file of 7 to 9 MB is read at once).

### The code

Counted without blank lines and comments: the five controllers and their units or modules; the
entry files and NestJS's application module are not counted, nor `src/leyyo.lazy.gen.ts`, written
by `leyyo gen`.

| Row                          | Files | Lines | Of them for the lazy loading                                                                                                              |
| ---------------------------- | ----- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo, eager controllers     | 5     | 90    | none                                                                                                                                      |
| Leyyo, `@Lazy()` controllers | 5     | 95    | 5: one `@Lazy()` per controller; `main.ts` imports `./leyyo.lazy.gen.ts` instead of the controllers                                       |
| Leyyo, units (`lazyEntry`)   | 10    | 115   | 5 units of 5 lines, a `lazyEntry` handle and a one-line handler per controller                                                            |
| NestJS, eager modules        | 5     | 60    | none                                                                                                                                      |
| NestJS, `LazyModuleLoader`   | 10    | 85    | 5 modules of 4 lines, a `LazyModuleLoader` injected and a four-line load per controller; the controllers move into the application module |

```ts
// Leyyo, @Lazy(): src/records/reports.controller.ts (the eager row is the same without @Lazy())
@Controller({ path: '/reports' })
@Fqn(FQN)
@Lazy()
@Public()
export class ReportsController {
  private readonly _reports = inject(ReportsService);

  @Get()
  @NoInput()
  @Output('string')
  monthly(): Promise<string> {
    return this._reports.monthly('2026-11');
  }
}

// NestJS, LazyModuleLoader: src/lazy/reports.controller.ts and src/lazy/reports.module.ts
@Controller('reports')
export class ReportsController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  @Get()
  async monthly(): Promise<string> {
    const { ReportsModule } = await import('./reports.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => ReportsModule);
    const { ReportsService } = await import('../areas/reports.service.js');
    return moduleRef.get(ReportsService).monthly('2026-11');
  }
}

@Module({ providers: [ReportsService] })
export class ReportsModule {}
```

nvl-9 found on 2026-11-27 that "Leyyo's lazy code is no simpler" (115 lines against 85). With
`@Lazy()` the lazy loading itself is simpler on Leyyo: one decorator per controller and one import
in `main.ts`, the controller written as an eager one (the service injected, the handler one line),
no unit, no handle, no FQN string; NestJS's lazy row adds a module per area, the two `import()`
paths and the `load` per handler, and must keep the controllers in the eager application module.
In total lines Leyyo is still longer (95 against 85, +12%), for the same reason as before: each
Leyyo controller has more imports and decorators (`@Fqn`, `@Public`, `@NoInput`, `@Output`) than a
NestJS one; eager against eager the gap is larger (90 against 60). Leyyo needs `leyyo gen` in its
build and its generated file in the repository.

### Against 2026-11-27

- **Leyyo:** the base is smaller. 137 modules (`@Lazy()`) or 146 (units) at start against 369,
  8 packages against 29, the heap about the same (15.8 against 16.3 MB), the first 200 151 ms
  against 198 ms (`@leyyo/core` 2.0.105 to 2.0.140, `@leyyo/server` 2.0.39 to 2.0.56). The first
  `/reports` is 35.3 ms against 29.9 ms.
- **NestJS:** unchanged packages (`@nestjs/core` 12.6.3); modules the same (849, 1,791), heap
  +0.2–0.3 MB, the lazy start 224 against 237 ms, eager 396 against 391 ms.
- **Method:** Node.js 26.12.1 (26.13.0 before: the machine's Node.js is 26.12.1 now); RSS now in
  every table, read with the heap. The RSS line of 2026-11-27 (60 MB Leyyo, 63 MB NestJS lazy,
  108 MB eager) cannot be reproduced: the preload of that day, run again today on the lazy NestJS
  row, reads 120 MB, as the new one does (122 MB), so those figures are not comparable with these.
  The `--expose-gc` flag is replaced by V8's flag at run time (the same heap within 0.3 MB on the
  same row); the eager Leyyo row and the bundled rows are new.
- **The machine:** other sessions ran builds and tests on it during these runs; the min–max
  ranges are wider than on 2026-11-27 (one slow run of 600 to 750 ms on several rows). A check
  run of 10 more processes per row, after the runs, gave medians inside the ranges above on every
  row.

## Not measured

- **Other bundlers and code splitting:** only esbuild into one file; not webpack
  (`nest build --builder webpack`), not esbuild with `splitting`, which would keep each area in a
  file of its own. Minified bundles are not measured (Leyyo would need `keepNames` there too).
- **Serverless platforms** (AWS Lambda, Azure Functions, Cloud Run): their cold start adds the
  sandbox, the runtime and the code download; only the part inside Node.js is measured here.
- **CommonJS output:** both sides are measured on the ES modules `nest new` 12 generates.
- **Other machines and Node.js versions:** one Apple M3 Max, Node.js 26; the file cache is warm.
- **Every area at once:** only the first request to one area (reports); the other four load the
  same way.
- **Throughput and latency under load** after the areas are loaded.
