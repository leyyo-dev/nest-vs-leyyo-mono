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

| Row                          | Where                          | How the areas load                                                                                                                                                                                                                                                                                                       |
| ---------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Leyyo, eager controllers     | `leyyo/`, `dist/eager-main.js` | the five controllers (`src/eager/`) are imported at start, each injecting its service, as a team writes it without lazy loading; served under `/eager/...`                                                                                                                                                               |
| Leyyo, `@Lazy()` controllers | `leyyo/`, `dist/main.js`       | each controller (`src/records/`) is marked `@Lazy()` and injects its service; `leyyo extract` writes its routes into `src/leyyo/gen/lazy.ts`, which `main.ts` imports first; the server mounts the routes from there and imports the controller's file (with its service and package) on its first request (common-1475) |
| Leyyo, units (`lazyEntry`)   | `leyyo/`, `dist/units-main.js` | the controllers are imported at start; each service is the entry of a unit (`defineUnit`), and the controller takes it through `lazyEntry<ReportsService>('velo.shop.ReportsService')` (common-1462), whose `get()` loads the unit on its first call; served under `/units/...`                                          |
| NestJS, eager modules        | `nest/`, `dist/eager-main.js`  | one module per area (controller and service), imported by the application module, as the documentation sets up feature modules                                                                                                                                                                                           |
| NestJS, `LazyModuleLoader`   | `nest/`, `dist/lazy-main.js`   | a lazily loaded module cannot register controllers, so the controllers sit in the application module and load their area's module with `LazyModuleLoader`, as the documentation shows                                                                                                                                    |

The three Leyyo rows are one package. `leyyo extract` reads a package as one application, so a lazy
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
node workspaces/lazy/commands/lazy.cjs --no-build --timing-only --suffix quiet  # the timings alone
node workspaces/lazy/commands/busy-quiet.cjs        # the timings of two saved runs side by side
npm test -w @leyyo/vs-nest-lazy               # nvl-t10 to nvl-t12, nvl-t79, nvl-t80
```

It prints the tables and writes every run to `results/lazy-<date>.json` (kept in the repository:
`results/lazy-2026-12-29.json` holds the runs of "Results", `results/lazy-2026-12-02.json` those of "The runs of 2026-12-02", `results/lazy-2026-12-02-quiet.json` the timings of "Busy against quiet machine"). With `--no-build` the bundles in `dist-bundle/` are
measured as they are too. It needs the Node.js of `.nvmrc` (it
refuses another major) and the root `npm install`.

## Method

1. **Built output.** Each application is built with its own `npm run build` (`tsc`; Leyyo runs
   `leyyo extract` first and adds its manifest) and started as `node dist/....js`; no tsx.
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
   unicode-properties and the `data/` and `standard-fonts/` folders of pdfkit, without which `/reports` fails on both sides. `dist/assets` is copied beside the bundle too: it
   holds the records `leyyo extract` wrote, which Leyyo reads at the start. NestJS's optional packages, which it `require`s in a `try` or
   imports only when installed (`@grpc/grpc-js`, `ioredis`, `amqplib`, `mqtt`, ... eight in all),
   are left external, or the bundle does not build. Leyyo needs `keepNames`: without it esbuild
   renames a class that shares its name with another (`ReportsController2`), the FQN taken from
   the class name no longer matches its record, and the lazy load fails with
   `leyyo.core.unit.entry-missing`; NestJS runs without it. No code splitting: the areas are in
   the one file, wrapped by esbuild so that they run on their first import, but read and parsed at
   start. The module counts of a bundle say nothing (one file) and are left out.

## Results (2026-12-29)

Node.js 24.22.1, macOS arm64, Apple M3 Max; ES modules (`"type": "module"`, `module: nodenext`);
`@leyyo/core` 2.0.323, `@leyyo/server` 2.0.172, `@leyyo/server-node` 2.0.49; `@nestjs/core` 12.7.6
on Express; esbuild 0.28.2; 20 fresh processes per row for the timing and 20 more for the modules,
the heap and the RSS; median (min–max), a single value when every run gave the same. The run took
1.7 minutes, from 12:59 local time; the load average was 3.21 before it (3.19 over five minutes)
and 4.41 after it. Every run: `results/lazy-2026-12-29.json`. The module counts of the bundled rows
say nothing (one file).

| Row                                   | Modules at start (app + packages) | Packages at start | Area packages at start                     | Modules after `/reports` | First 200 of `/ping` | First `/reports`    | Spawn to `/reports` | Heap at start       | Heap after `/reports` | RSS at start     | RSS after `/reports` |
| ------------------------------------- | --------------------------------- | ----------------- | ------------------------------------------ | ------------------------ | -------------------- | ------------------- | ------------------- | ------------------- | --------------------- | ---------------- | -------------------- |
| Leyyo, eager controllers              | 1,166 (13 + 1,153)                | 156               | luxon, stripe, pdfkit, nodemailer, exceljs | 1,168                    | 295 ms (277–323)     | 7.6 ms (6.8–8.6)    | 302 ms (283–331)    | 36.1 MB (35.9–36.2) | 36.5 MB               | 155 MB (150–159) | 157 MB (150–162)     |
| Leyyo, `@Lazy()` controllers          | 178 (4 + 174)                     | 9                 | none                                       | 231                      | 146 ms (138–158)     | 30.7 ms (28.9–34.0) | 177 ms (167–191)    | 19.0 MB             | 23.0 MB               | 113 MB (111–117) | 122 MB (119–126)     |
| Leyyo, units (`lazyEntry`)            | 187 (13 + 174)                    | 9                 | none                                       | 239                      | 146 ms (141–154)     | 29.1 ms (26.8–31.5) | 175 ms (169–184)    | 19.2 MB             | 23.1 MB               | 113 MB (110–117) | 121 MB (117–124)     |
| NestJS, eager modules                 | 1,796 (13 + 1,783)                | 215               | luxon, stripe, pdfkit, nodemailer, exceljs | 1,798                    | 338 ms (321–472)     | 6.9 ms (4.8–7.5)    | 344 ms (328–479)    | 35.4 MB             | 35.8 MB               | 155 MB (152–158) | 156 MB (152–159)     |
| NestJS, `LazyModuleLoader`            | 854 (8 + 846)                     | 85                | none                                       | 907                      | 193 ms (186–202)     | 26.5 ms (25.9–28.3) | 219 ms (212–228)    | 18.9 MB             | 22.8 MB               | 114 MB (110–118) | 121 MB (117–127)     |
| Leyyo, eager controllers, bundled     | 1 (1 + 0)                         | 0                 | none                                       | 3                        | 187 ms (182–199)     | 7.1 ms (6.4–9.1)    | 194 ms (189–207)    | 24.3 MB (24.2–24.5) | 24.8 MB (24.8–25.3)   | 149 MB (144–153) | 150 MB (145–154)     |
| Leyyo, `@Lazy()` controllers, bundled | 1 (1 + 0)                         | 0                 | none                                       | 3                        | 156 ms (153–163)     | 18.6 ms (18.2–21.2) | 175 ms (172–183)    | 17.3 MB             | 19.7 MB               | 126 MB (122–130) | 136 MB (132–140)     |
| Leyyo, units (`lazyEntry`), bundled   | 1 (1 + 0)                         | 0                 | none                                       | 3                        | 154 ms (150–160)     | 17.5 ms (17.2–19.4) | 172 ms (168–178)    | 17.3 MB             | 19.6 MB               | 128 MB (124–131) | 137 MB (132–142)     |
| NestJS, eager modules, bundled        | 1 (1 + 0)                         | 0                 | none                                       | 3                        | 198 ms (193–215)     | 5.0 ms (4.8–6.2)    | 203 ms (198–220)    | 26.0 MB             | 26.4 MB               | 158 MB (153–161) | 159 MB (154–162)     |
| NestJS, `LazyModuleLoader`, bundled   | 1 (1 + 0)                         | 0                 | none                                       | 3                        | 167 ms (163–192)     | 16.5 ms (15.8–18.9) | 184 ms (179–208)    | 19.0 MB             | 21.3 MB               | 140 MB (137–142) | 147 MB (145–151)     |

### Like with like

(Nest − Leyyo) / Nest of the medians, positive when Leyyo is lower; in brackets the range the
min–max values allow; "equal" where the min–max ranges overlap.

#### Eager against eager

| Measure                  | Leyyo               | NestJS           | (Nest − Leyyo) / Nest    |
| ------------------------ | ------------------- | ---------------- | ------------------------ |
| Modules at start         | 1,166               | 1,796            | +35%                     |
| Modules after `/reports` | 1,168               | 1,798            | +35%                     |
| First 200 of `/ping`     | 295 ms (277–323)    | 338 ms (321–472) | equal (+13%, −1 to +41)  |
| First `/reports`         | 7.6 ms (6.8–8.6)    | 6.9 ms (4.8–7.5) | equal (−10%, −79 to +10) |
| Spawn to `/reports`      | 302 ms (283–331)    | 344 ms (328–479) | equal (+12%, −1 to +41)  |
| Heap at start            | 36.1 MB (35.9–36.2) | 35.4 MB          | −2% (−2 to −1)           |
| Heap after `/reports`    | 36.5 MB             | 35.8 MB          | −2%                      |
| RSS at start             | 155 MB (150–159)    | 155 MB (152–158) | equal (−0%, −5 to +5)    |
| RSS after `/reports`     | 157 MB (150–162)    | 156 MB (152–159) | equal (−1%, −6 to +6)    |

#### Lazy against lazy: `@Lazy()` controllers and `LazyModuleLoader`

| Measure                  | Leyyo               | NestJS              | (Nest − Leyyo) / Nest |
| ------------------------ | ------------------- | ------------------- | --------------------- |
| Modules at start         | 178                 | 854                 | +79%                  |
| Modules after `/reports` | 231                 | 907                 | +75%                  |
| First 200 of `/ping`     | 146 ms (138–158)    | 193 ms (186–202)    | +24% (+15 to +32)     |
| First `/reports`         | 30.7 ms (28.9–34.0) | 26.5 ms (25.9–28.3) | −16% (−32 to −2)      |
| Spawn to `/reports`      | 177 ms (167–191)    | 219 ms (212–228)    | +19% (+10 to +27)     |
| Heap at start            | 19.0 MB             | 18.9 MB             | −1%                   |
| Heap after `/reports`    | 23.0 MB             | 22.8 MB             | −1%                   |
| RSS at start             | 113 MB (111–117)    | 114 MB (110–118)    | equal (+0%, −6 to +6) |
| RSS after `/reports`     | 122 MB (119–126)    | 121 MB (117–127)    | equal (−1%, −8 to +6) |

#### Lazy against lazy: units and `LazyModuleLoader`

| Measure                  | Leyyo               | NestJS              | (Nest − Leyyo) / Nest   |
| ------------------------ | ------------------- | ------------------- | ----------------------- |
| Modules at start         | 187                 | 854                 | +78%                    |
| Modules after `/reports` | 239                 | 907                 | +74%                    |
| First 200 of `/ping`     | 146 ms (141–154)    | 193 ms (186–202)    | +24% (+17 to +30)       |
| First `/reports`         | 29.1 ms (26.8–31.5) | 26.5 ms (25.9–28.3) | equal (−10%, −22 to +5) |
| Spawn to `/reports`      | 175 ms (169–184)    | 219 ms (212–228)    | +20% (+13 to +26)       |
| Heap at start            | 19.2 MB             | 18.9 MB             | −2%                     |
| Heap after `/reports`    | 23.1 MB             | 22.8 MB             | −1% (−2 to −1)          |
| RSS at start             | 113 MB (110–117)    | 114 MB (110–118)    | equal (+0%, −7 to +7)   |
| RSS after `/reports`     | 121 MB (117–124)    | 121 MB (117–127)    | equal (+0%, −6 to +8)   |

#### Eager against eager, bundled

| Measure               | Leyyo               | NestJS           | (Nest − Leyyo) / Nest  |
| --------------------- | ------------------- | ---------------- | ---------------------- |
| First 200 of `/ping`  | 187 ms (182–199)    | 198 ms (193–215) | equal (+5%, −3 to +15) |
| First `/reports`      | 7.1 ms (6.4–9.1)    | 5.0 ms (4.8–6.2) | −43% (−88 to −4)       |
| Spawn to `/reports`   | 194 ms (189–207)    | 203 ms (198–220) | equal (+4%, −5 to +14) |
| Heap at start         | 24.3 MB (24.2–24.5) | 26.0 MB          | +7% (+6 to +7)         |
| Heap after `/reports` | 24.8 MB (24.8–25.3) | 26.4 MB          | +6% (+4 to +6)         |
| RSS at start          | 149 MB (144–153)    | 158 MB (153–161) | equal (+6%, +0 to +10) |
| RSS after `/reports`  | 150 MB (145–154)    | 159 MB (154–162) | equal (+6%, −0 to +10) |

#### Lazy against lazy: `@Lazy()` controllers and `LazyModuleLoader`, bundled

| Measure               | Leyyo               | NestJS              | (Nest − Leyyo) / Nest   |
| --------------------- | ------------------- | ------------------- | ----------------------- |
| First 200 of `/ping`  | 156 ms (153–163)    | 167 ms (163–192)    | equal (+7%, −0 to +20)  |
| First `/reports`      | 18.6 ms (18.2–21.2) | 16.5 ms (15.8–18.9) | equal (−13%, −34 to +4) |
| Spawn to `/reports`   | 175 ms (172–183)    | 184 ms (179–208)    | equal (+5%, −3 to +18)  |
| Heap at start         | 17.3 MB             | 19.0 MB             | +9%                     |
| Heap after `/reports` | 19.7 MB             | 21.3 MB             | +7%                     |
| RSS at start          | 126 MB (122–130)    | 140 MB (137–142)    | +9% (+6 to +14)         |
| RSS after `/reports`  | 136 MB (132–140)    | 147 MB (145–151)    | +8% (+3 to +12)         |

#### Lazy against lazy: units and `LazyModuleLoader`, bundled

| Measure               | Leyyo               | NestJS              | (Nest − Leyyo) / Nest  |
| --------------------- | ------------------- | ------------------- | ---------------------- |
| First 200 of `/ping`  | 154 ms (150–160)    | 167 ms (163–192)    | +8% (+2 to +22)        |
| First `/reports`      | 17.5 ms (17.2–19.4) | 16.5 ms (15.8–18.9) | equal (−6%, −23 to +9) |
| Spawn to `/reports`   | 172 ms (168–178)    | 184 ms (179–208)    | +6% (+0 to +20)        |
| Heap at start         | 17.3 MB             | 19.0 MB             | +9%                    |
| Heap after `/reports` | 19.6 MB             | 21.3 MB             | +8%                    |
| RSS at start          | 128 MB (124–131)    | 140 MB (137–142)    | +8% (+4 to +13)        |
| RSS after `/reports`  | 137 MB (132–142)    | 147 MB (145–151)    | +7% (+2 to +12)        |

### What the numbers say

- **Start of the lazy rows, plain builds: Leyyo is lower beyond the ranges.** 146 ms on both Leyyo rows
  against 193 ms on `LazyModuleLoader` (24%); spawn to the first report 177 and 175 ms against 219 ms.
- **Start of the eager rows: equal.** 295 ms (277–323) against 338 ms (321–472). Leyyo's median is 13%
  lower and the ranges overlap by 2 ms.
- **First `/reports`, lazy, plain builds: NestJS is ahead.** 26.5 ms on `LazyModuleLoader` against
  30.7 ms on `@Lazy()`, 16% more on Leyyo's side beyond the ranges (28.9 ms at the least against 28.3
  ms at the most). On units it is 29.1 ms and equal by the ranges. In both runs of 2026-12-02 the
  medians were in the same order and the ranges overlapped. Both sides load the same 53 modules for it;
  where the 4 ms go was not measured.
- **First `/reports`, eager and bundled: NestJS is ahead**, 5.0 against 7.1 ms (43%), the ranges apart by
  0.2 ms. On the plain eager rows it is 6.9 against 7.6 ms, equal. No package is loaded in this
  request; what the difference is was not measured.
- **Heap, plain builds: NestJS is lower by 1 to 2%.** 35.4 against 36.1 MB eager, 18.9 against 19.0 and
  19.2 MB lazy. The ranges do not overlap because the heap hardly moves between runs; the size is
  0.1 to 0.7 MB. On 2026-12-02 Leyyo was lower by 7% eager and 14 to 15% lazy: since then Leyyo's heap
  grew by 3.2 to 3.6 MB and NestJS's by 0.3 to 0.6 MB, with other package versions on both sides and
  another major of Node.js.
- **Heap, bundled: Leyyo is lower by 6 to 9%**, 24.3 against 26.0 MB eager and 17.3 against 19.0 MB lazy
  at the start (12 to 16% on 2026-12-02).
- **RSS is equal** on every plain pair. In the bundles Leyyo is lower on the lazy pairs (126 and 128
  against 140 MB at the start, 8 to 9%), and equal on the eager one (149 against 158 MB).
- **Modules: Leyyo loads fewer**, 178 and 187 against 854 at the start of the lazy rows, 1,166 against
  1,796 on the eager ones. This is the framework under the areas (NestJS on Express and its
  dependencies, see `workspaces/footprint`), not the lazy loading: every lazy row keeps every area
  package out of the start.
- **Bundling closes most of the gap at the start.** Bundled, the eager pair (187 against 198 ms) and
  `@Lazy()` (156 against 167 ms) are equal; units are lower than `LazyModuleLoader`, 154 ms (150–160)
  against 167 ms (163–192), 8%. Bundling helps the eager starts (295 to 187 ms on Leyyo, 338 to 198 ms
  on NestJS) and NestJS's lazy start (193 to 167 ms), and makes Leyyo's lazy starts slower (146 to 156
  and 154 ms), since esbuild puts the areas into the file that is read at the start.
- **Lazy against eager on one side** (not a headline, the size of what deferring saves): Leyyo 988
  modules, 17.1 MB of heap and 149 ms at the start with `@Lazy()`; NestJS 942 modules, 16.5 MB and
  145 ms.

### The code

Counted without blank lines and comments: the five controllers and their units or modules; the
entry files and NestJS's application module are not counted, nor `src/leyyo/gen/lazy.ts`, written
by `leyyo extract`.

| Row                          | Files | Lines | Of them for the lazy loading                                                                                                              |
| ---------------------------- | ----- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo, eager controllers     | 5     | 90    | none                                                                                                                                      |
| Leyyo, `@Lazy()` controllers | 5     | 95    | 5: one `@Lazy()` per controller; `main.ts` imports `./src/leyyo/gen/lazy.ts` instead of the controllers                                   |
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
NestJS one; eager against eager the gap is larger (90 against 60). Leyyo needs `leyyo extract` in its
build and its generated file in the repository.

## The runs of 2026-12-02 (core 2.0.140)

Superseded by "Results". Two runs of that day: a full one on a busy machine, and the timings alone on
a quieter one ("Busy against quiet machine").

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

### Like with like, 2026-12-02

(Nest − Leyyo) / Nest of the medians, positive when Leyyo is lower; in brackets the range the
min–max values allow; "equal" where the min–max ranges overlap. The two rows marked "(quiet)"
changed their verdict in the run on a quieter machine (see "Busy against quiet machine"); every
other timing kept it, and the bundled table is unchanged.

| Measure                  | Eager: Leyyo / NestJS                    | Eager                    | Lazy: `@Lazy()` / `LazyModuleLoader`     | Lazy                     | Lazy: units / `LazyModuleLoader`         | Lazy                     |
| ------------------------ | ---------------------------------------- | ------------------------ | ---------------------------------------- | ------------------------ | ---------------------------------------- | ------------------------ |
| Modules at start         | 1,125 / 1,791                            | +37%                     | 137 / 849                                | +84%                     | 146 / 849                                | +83%                     |
| Modules after `/reports` | 1,127 / 1,793                            | +37%                     | 190 / 902                                | +79%                     | 198 / 902                                | +78%                     |
| First 200 of `/ping`     | 282 (260–303) / 334 (304–363) ms (quiet) | **+16% (+0 to +28)**     | 136 (124–146) / 195 (180–217) ms (quiet) | **+30% (+19 to +43)**    | 137 (125–156) / 195 (180–217) ms (quiet) | **+30% (+13 to +42)**    |
| First `/reports`         | 5.5 (4.9–6.4) / 6.6 (4.9–9.2) ms         | equal (+16%, −30 to +47) | 35.3 (32.8–76.7) / 32.3 (28.3–45.7) ms   | equal (−9%, −171 to +28) | 33.8 (30.9–76.3) / 32.3 (28.3–45.7) ms   | equal (−5%, −169 to +32) |
| Spawn to `/reports`      | 287 / 341 ms (quiet)                     | **+16% (+1 to +28)**     | 170 / 225 ms (quiet)                     | **+24% (+12 to +38)**    | 167 / 225 ms (quiet)                     | **+26% (+9 to +38)**     |
| Heap at start            | 32.5 / 34.8 MB                           | +7%                      | 15.8 / 18.6 MB                           | +15%                     | 16.0 / 18.6 MB                           | +14%                     |
| Heap after `/reports`    | 32.9 / 35.2 MB                           | +7%                      | 19.9 / 22.6 MB                           | +12%                     | 20.0 / 22.6 MB                           | +11% (+11 to +12)        |
| RSS at start             | 163 / 163 MB                             | equal (+0%, −3 to +3)    | 118 / 120 MB                             | equal (+2%, −1 to +5)    | 118 / 120 MB                             | equal (+2%, −2 to +6)    |
| RSS after `/reports`     | 163 / 164 MB                             | equal (+0%, −3 to +4)    | 127 / 129 MB                             | equal (+2%, −1 to +5)    | 126 / 129 MB                             | equal (+3%, −2 to +7)    |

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

### What the numbers of 2026-12-02 said

- **Every time was "equal" by the rule in the busy run.** The medians favour Leyyo at start (151
  against 224 ms lazy, 336 against 396 ms eager), but one slow run on either side (673 ms on the
  unit row, 734 ms on the eager NestJS row) made the min–max ranges overlap. On a quieter machine
  the start and spawn to `/reports` are lower on Leyyo beyond the spread, eager and lazy (+16% to
  +30%); the bundled rows stay equal. The first `/reports` is equal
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

### Busy against quiet machine

The 2026-12-02 runs above were taken while other sessions built and tested on the machine; each
row had one or two slow runs, and they made every timing "equal" while the medians differed by
15–37%. The timing pass alone (first 200, first `/reports`, spawn to `/reports`, plain and
bundled) was run again the same day without other builds and tests:
`node workspaces/lazy/commands/lazy.cjs --no-build --timing-only --suffix quiet`, the same
method (N = 20, the rows alternating, a fresh process per run, the built output), the builds of
commit `692dff6` as they were and the bundles of the busy run (`dist-bundle/`, not made again).
One difference: the plain Leyyo rows load `@leyyo/core` from `node_modules`, which is 2.0.141
in the lock of `692dff6` (installed after the busy run, which used 2.0.140; the patch is a small
change in how a handler's answer is chosen); the bundles still hold 2.0.140. Modules, heap and RSS are
not run again: they do not depend on the load. Every run: `results/lazy-2026-12-02-quiet.json`;
both runs side by side: `node workspaces/lazy/commands/busy-quiet.cjs`.

**How the machine was kept quiet, and how quiet it was.** Before the run the 1-minute load
average was checked every 2 minutes for 30 minutes, waiting for it to fall below 2.5; it never
did (3.99 to 12.24, 15:00–15:30), so the run started anyway. The load came from processes that
are not Node.js and could not be stopped: the Docker Desktop VM, running the containers of other
projects at 63–295% CPU through the whole run, and a Chrome renderer at about 60%. No build or
test of another session ran during the parts kept here: a 15-second sampler logged every
process above 50% CPU, and before and after each part there was no other Node.js process using
the CPU (only idle helpers of other apps at 0%). The first try of the heavy calls overlapped
another session's `tsc --noEmit` and `vitest` (170–190% CPU from 15:42:40 to its end), so that
part was run again whole; in the repeat a `tsc` showed in one 15-second sample only (15:46:25),
under the one-minute rule.

| Part (local time)                 | Load average before (1, 5, 15 min) | After            |
| --------------------------------- | ---------------------------------- | ---------------- |
| `lazy` timings, 15:31–15:32       | 6.46, 7.29, 6.98                   | 5.39, 6.86, 6.84 |
| Step curve timings, 15:32–15:33   | 5.39, 6.86, 6.84                   | 3.23, 5.79, 6.43 |
| Job timings, 15:33–15:34          | 3.23, 5.79, 6.43                   | 4.18, 5.58, 6.30 |
| Heavy calls (repeat), 15:44–15:53 | 4.02, 4.10, 5.04                   | 6.10, 5.66, 5.43 |

So "quiet" means no other builds or tests, not an idle machine: the load stayed at 3 to 6.5, as
high as before, but steady. It shows in the spread: NestJS's eager start has a p10–p90 of 310–350
ms instead of 356–566 ms, and the slowest start of a plain row is 363 ms instead of 600–770 ms. A
few slow runs remain (239 ms on the bundled `@Lazy()` row against a median of 159 ms; 142 ms on
the first isolated report against 83 ms).

Across both topics 19 timing verdicts changed between the busy and the quiet run: 17 are now
lower on Leyyo beyond the spread and 2 on NestJS (the eager sum of the twenty first calls, the first
reminders run on `scheduler.lazy`); two more rows stayed equal and only changed the side of the
lower median. The payouts row was beyond the spread in both runs.

Median (min–max; p10–p90), Leyyo / NestJS, ms; p10 and p90 linear between the nearest runs. The
verdict stays on min–max: "equal" where the ranges overlap, otherwise (Nest − Leyyo) / Nest of
the medians; in bold the verdicts that changed. The busy figures come from the saved JSON, so a
median can differ from the table above by 1 in the last digit (the JSON keeps rounded runs).

| Pair                                          | Measure              | Busy: Leyyo / NestJS                                      | Busy                      | Quiet: Leyyo / NestJS                                     | Quiet                    |
| --------------------------------------------- | -------------------- | --------------------------------------------------------- | ------------------------- | --------------------------------------------------------- | ------------------------ |
| Eager                                         | First 200 of `/ping` | 336 (300–446; 311–398) / 396 (343–734; 356–566)           | equal (+15%, −30 to +59)  | 282 (260–303; 265–298) / 334 (304–363; 310–350)           | **+16% (+0 to +28)**     |
| Eager                                         | First `/reports`     | 5.5 (4.9–6.4; 5.2–5.9) / 6.6 (4.9–9.2; 5.0–8.6)           | equal (+16%, −31 to +47)  | 5.1 (4.5–6.1; 4.6–5.9) / 5.9 (4.5–12.2; 4.7–7.6)          | equal (+14%, −36 to +63) |
| Eager                                         | Spawn to `/reports`  | 341 (305–452; 316–404) / 403 (350–742; 363–574)           | equal (+15%, −29 to +59)  | 287 (266–308; 270–303) / 341 (310–369; 318–356)           | **+16% (+1 to +28)**     |
| Lazy: `@Lazy()` / `LazyModuleLoader`          | First 200 of `/ping` | 151 (140–210; 142–159) / 225 (199–336; 212–305)           | equal (+33%, −6 to +58)   | 136 (124–146; 131–142) / 195 (180–217; 183–200)           | **+30% (+19 to +43)**    |
| Lazy: `@Lazy()` / `LazyModuleLoader`          | First `/reports`     | 35.3 (32.8–76.7; 33.8–41.6) / 32.3 (28.3–45.7; 29.7–36.7) | equal (−9%, −171 to +28)  | 32.3 (28.1–34.4; 28.8–34.2) / 27.9 (24.7–30.8; 25.7–30.4) | equal (−16%, −39 to +9)  |
| Lazy: `@Lazy()` / `LazyModuleLoader`          | Spawn to `/reports`  | 187 (173–268; 178–203) / 257 (228–372; 241–342)           | equal (+27%, −18 to +53)  | 170 (152–179; 161–176) / 225 (204–245; 209–230)           | **+24% (+12 to +38)**    |
| Lazy: units / `LazyModuleLoader`              | First 200 of `/ping` | 157 (145–673; 148–178) / 225 (199–336; 212–305)           | equal (+30%, −238 to +57) | 137 (125–156; 127–144) / 195 (180–217; 183–200)           | **+30% (+13 to +42)**    |
| Lazy: units / `LazyModuleLoader`              | First `/reports`     | 33.9 (30.9–76.3; 31.3–40.0) / 32.3 (28.3–45.7; 29.7–36.7) | equal (−5%, −170 to +32)  | 29.1 (26.3–33.1; 26.5–31.6) / 27.9 (24.7–30.8; 25.7–30.4) | equal (−4%, −34 to +15)  |
| Lazy: units / `LazyModuleLoader`              | Spawn to `/reports`  | 191 (176–749; 180–217) / 257 (228–372; 241–342)           | equal (+26%, −229 to +53) | 167 (151–185; 154–175) / 225 (204–245; 209–230)           | **+26% (+9 to +38)**     |
| Bundled, eager                                | First 200 of `/ping` | 206 (194–276; 195–242) / 220 (205–344; 213–251)           | equal (+7%, −35 to +44)   | 186 (170–226; 178–196) / 200 (182–212; 190–209)           | equal (+7%, −24 to +20)  |
| Bundled, eager                                | First `/reports`     | 5.9 (5.2–7.5; 5.4–6.4) / 5.7 (5.0–13.6; 5.3–7.8)          | equal (−4%, −50 to +62)   | 5.5 (4.7–6.6; 5.0–6.3) / 5.0 (4.6–6.2; 4.8–5.6)           | equal (−10%, −43 to +24) |
| Bundled, eager                                | Spawn to `/reports`  | 211 (199–282; 201–248) / 226 (210–352; 218–258)           | equal (+6%, −34 to +43)   | 191 (175–232; 183–202) / 205 (186–218; 195–214)           | equal (+7%, −25 to +20)  |
| Bundled, lazy: `@Lazy()` / `LazyModuleLoader` | First 200 of `/ping` | 171 (162–342; 163–197) / 181 (174–288; 175–219)           | equal (+6%, −97 to +44)   | 159 (145–239; 154–167) / 166 (153–175; 158–173)           | equal (+4%, −56 to +17)  |
| Bundled, lazy: `@Lazy()` / `LazyModuleLoader` | First `/reports`     | 20.3 (19.4–29.0; 19.6–22.3) / 17.9 (16.7–27.6; 17.3–19.2) | equal (−13%, −74 to +30)  | 19.3 (17.1–21.1; 17.7–21.1) / 16.6 (15.0–18.5; 15.5–18.3) | equal (−16%, −41 to +8)  |
| Bundled, lazy: `@Lazy()` / `LazyModuleLoader` | Spawn to `/reports`  | 191 (182–367; 182–218) / 198 (191–307; 193–238)           | equal (+4%, −92 to +41)   | 179 (162–257; 171–186) / 182 (171–193; 174–191)           | equal (+2%, −50 to +16)  |
| Bundled, lazy: units / `LazyModuleLoader`     | First 200 of `/ping` | 168 (160–208; 161–181) / 181 (174–288; 175–219)           | equal (+7%, −20 to +44)   | 155 (146–165; 146–161) / 166 (153–175; 158–173)           | equal (+7%, −8 to +17)   |
| Bundled, lazy: units / `LazyModuleLoader`     | First `/reports`     | 19.4 (17.7–23.9; 18.2–22.0) / 17.9 (16.7–27.6; 17.3–19.2) | equal (−8%, −43 to +36)   | 19.0 (16.1–20.4; 17.0–19.6) / 16.6 (15.0–18.5; 15.5–18.3) | equal (−14%, −36 to +13) |
| Bundled, lazy: units / `LazyModuleLoader`     | Spawn to `/reports`  | 187 (178–231; 180–203) / 198 (191–307; 193–238)           | equal (+6%, −21 to +42)   | 173 (162–185; 163–181) / 182 (171–193; 174–191)           | equal (+5%, −8 to +16)   |

What changed:

- **Six timings are no longer equal; Leyyo is lower on all six.** The start (first 200 of
  `/ping`) and spawn to `/reports` on the plain builds: eager +16% (282 against 334 ms), lazy
  +30% (`@Lazy()` 136 and units 137 against 195 ms), spawn to `/reports` +16%, +24% and +26%.
  The eager pair only just: the ranges miss each other by 1 ms (303 against 304 ms).
- **Still equal, with NestJS's median lower:** the first `/reports` of both lazy pairs (27.9 ms
  against 32.3 ms on `@Lazy()`, −16%, and 29.1 ms on units, −4%), bundled too (16.6 against 19.3
  and 19.0 ms, −16% and −14%), and the eager bundled first `/reports` (5.0 against 5.5 ms,
  −10%). The p10–p90 of the lazy `@Lazy()` pair barely touch (28.8–34.2 against 25.7–30.4 ms):
  NestJS's `LazyModuleLoader` answers its first report a little sooner in most runs, inside the
  rule's "equal".
- **Still equal, with Leyyo's median lower:** the eager first `/reports` (+14%), every bundled
  start and spawn (+2% to +7%). Bundled, the two frameworks start within 7–14 ms of each other.
- **Every run got faster** on both sides (Leyyo's lazy start 151 → 136 ms, NestJS's 225 → 195
  ms), and the slow outliers are gone, so the ranges are what separate the rows, not the medians.

## Not measured

- **Other bundlers and code splitting:** only esbuild into one file; not webpack
  (`nest build --builder webpack`), not esbuild with `splitting`, which would keep each area in a
  file of its own. Minified bundles are not measured (Leyyo would need `keepNames` there too).
- **Serverless platforms** (AWS Lambda, Azure Functions, Cloud Run): their cold start adds the
  sandbox, the runtime and the code download; only the part inside Node.js is measured here.
- **CommonJS output:** both sides are measured on the ES modules `nest new` 12 generates.
- **Other machines and Node.js versions:** one Apple M3 Max, Node.js 24 (26 on 2026-12-02); the file cache is warm.
- **Every area at once:** only the first request to one area (reports); the other four load the
  same way.
- **Throughput and latency under load** after the areas are loaded.
