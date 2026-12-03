<!-- prettier-ignore-start -->
<!-- banner:start -->
```text
                                ░██
                                ░██
░████████  ░███████  ░███████░████████    ░██    ░██ ░███████
░██    ░██░██    ░██░██         ░██░██████░██    ░██░██
░██    ░██░█████████ ░███████   ░██        ░██  ░██  ░███████
░██    ░██░██              ░██  ░██         ░██░██         ░██
░██    ░██ ░███████  ░███████    ░████       ░███    ░███████

░██
░██
░██ ░███████ ░██    ░██░██    ░██ ░███████
░██░██    ░██░██    ░██░██    ░██░██    ░██
░██░█████████░██    ░██░██    ░██░██    ░██
░██░██       ░██   ░███░██   ░███░██    ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████
                    ░██       ░██
              ░███████  ░███████

░█████████████  ░███████ ░████████  ░███████
░██   ░██   ░██░██    ░██░██    ░██░██    ░██
░██   ░██   ░██░██    ░██░██    ░██░██    ░██
░██   ░██   ░██░██    ░██░██    ░██░██    ░██
░██   ░██   ░██ ░███████ ░██    ░██ ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 monorepo
🟩 nestjs
🟩 comparison
🟩 velo

🟦 typescript

🟥 x-monorepo

# @leyyo/nest-vs-leyyo-mono

NestJS next to Leyyo, topic by topic. Every topic is a small web shop of Velo written twice, once
on NestJS and once on Leyyo, and a suite of scenarios that sends both applications the same
requests and asserts what each really answers. A claim about either framework is a test that
runs it, not a sentence.

Both sides are written the way their documentation tells a normal team to write them, neither
crippled nor tuned: design is compared to design, bugs to bugs. Where NestJS does not show a
reported pitfall on its current major, the test records what it does instead; where Leyyo has a
defect, the test asserts it as it is today, so it flips when it is fixed.

Everything of Velo is made up; see
[Velo is made up](https://github.com/leyyo-dev/test-mono/blob/main/docs/velo.md).

## Tested versions

| Side   | Packages                                                                                                                                                                                                                                            |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NestJS | `@nestjs/*` 12.6.3 on Express, `@nestjs/cqrs` 12.1.3, `@nestjs/schedule` 12.0.4, class-validator 0.15.1, class-transformer 0.5.1, kafkajs 2.2.4; `@nestjs/graphql` and `@nestjs/apollo` 14.2.2, `@apollo/server` 5.5.2, graphql 16.15.0             |
| Leyyo  | `@leyyo/core` 2.0.140, `@leyyo/server` 2.0.56 on `@leyyo/server-node`, `@leyyo/security`, `@leyyo/broker-kafka`, `@leyyo/scheduler`, `@leyyo/websocket`, `@leyyo/app-events`; `@leyyo/graphql` 2.0.31, `@leyyo/graphql-http` 2.0.16, graphql 17.1.0 |
| Node   | 26 (`.nvmrc`), `engines` `>=24`                                                                                                                                                                                                                     |

`@nestjs/graphql` 14 is the GraphQL package of NestJS 12. Apollo Server 5 takes graphql 16 and
Leyyo's GraphQL graphql 17, so the Nest GraphQL application has a graphql 16 of its own (the
`overrides` of the root `package.json`).

## Layout

Every topic is a folder of three workspaces: `leyyo/` and `nest/` are the applications, each
built with its own compiler settings (Leyyo on the standard decorators, NestJS on TypeScript's
legacy decorators and their metadata), and `suite/` holds the scenarios.

| Folder                     | Topic                                                                                                               | Scenarios                              | Needs              |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ------------------ |
| `workspaces/validation`    | input validation (A6, A7, A8, A9, C1)                                                                               | samples-t1 to samples-t8               | nothing            |
| `workspaces/output-routes` | answers and routes (A10, A11, A14)                                                                                  | samples-t9 to samples-t12              | nothing            |
| `workspaces/di`            | dependency injection (A1)                                                                                           | samples-t13                            | nothing            |
| `workspaces/websocket`     | WebSocket authentication (A21)                                                                                      | samples-t14                            | nothing            |
| `workspaces/messaging`     | events on Kafka (A22, A23, A24)                                                                                     | samples-t15 to samples-t17             | `ly-kafka-test`    |
| `workspaces/cron`          | a cron job on two replicas (A25)                                                                                    | samples-t18                            | `ly-postgres`      |
| `workspaces/shutdown`      | SIGTERM while a request runs (A28)                                                                                  | samples-t19                            | nothing            |
| `workspaces/interceptor`   | interceptors and guards (A15)                                                                                       | samples-t20                            | nothing            |
| `workspaces/cqrs`          | in-process events (A26)                                                                                             | samples-t21                            | nothing            |
| `workspaces/graphql`       | GraphQL: N+1, guards per field, errors (A27)                                                                        | nvl-t1 to nvl-t5                       | nothing            |
| `workspaces/lazy`          | lazy loading: five feature areas, eager and lazy on both sides, plain and bundled (nvl-9)                           | nvl-t10 to nvl-t12, nvl-t79, nvl-t80   | nothing            |
| `workspaces/lazy-curve`    | where lazy loading pays: twenty areas and four jobs over a simulated week, a worker per heavy call (nvl-68, nvl-76) | nvl-t69 to nvl-t74, nvl-t81 to nvl-t87 | nothing            |
| `workspaces/footprint`     | the size and the start of a new application (common-78): `node_modules`, packages, the first 200                    | –                                      | the Leyyo registry |
| `workspaces/shared`        | what the topics share: the shop data, the NestJS bootstrap, the helpers of the suites                               | –                                      | –                  |

The Leyyo applications each attach their own HTTP server and security: in Leyyo only the
application attaches providers, never a package it imports (common-t938).

## Run it

Once, at the root (the `@leyyo` packages come from the Leyyo registry through `@leyyo:registry`
in `.npmrc` until they are published to npm):

```sh
npm install
```

Every topic (it builds every workspace first):

```sh
npm test
```

One topic; its suite builds the shared workspace and its two applications first:

```sh
npm test -w @leyyo/nest-vs-leyyo-graphql
```

The messaging and cron scenarios need the containers `ly-kafka-test` and `ly-postgres` of the
leyyo catalog (`test-containers/README.md` of leyyo/docker-compose; start them with
`docker compose -f ~/projects/leyyo/docker-compose/test-containers/compose.yaml --profile kafka-test --profile postgres up -d`)
and their keys; without the keys they are skipped. Both applications of a topic read the same keys:

```sh
export BROKER_KAFKA_BROKERS=localhost:39095
export SQL_POSTGRES_HOST=127.0.0.1 SQL_POSTGRES_PORT=35432 SQL_POSTGRES_DATABASE=leyyo_test
export SQL_POSTGRES_USER=leyyo SQL_POSTGRES_PASSWORD='Foobar123!!'
npm test
```

Each Kafka run makes topics of its own (`shop-leyyo-{run}.*`, `shop-nest-{run}.*`) and deletes
them at the end; each cron run writes rows of its own into `samples_cron_ticks` and deletes them.

One application on its own, then try it with `curl`:

```sh
npm run build -w @leyyo/nest-vs-leyyo-shared
npm run build -w @leyyo/nest-vs-leyyo-validation-leyyo
npm start -w @leyyo/nest-vs-leyyo-validation-leyyo   # http://127.0.0.1:7261 (PRJ_PORT)

npm run build -w @leyyo/nest-vs-leyyo-validation-nest
npm start -w @leyyo/nest-vs-leyyo-validation-nest    # http://127.0.0.1:7262 (PORT)

curl 'http://127.0.0.1:7261/bikes?inStock=false'
curl 'http://127.0.0.1:7262/bikes?inStock=false'
```

## What each answers

| Pitfall                                                                                | NestJS answers                                                                                                                                               | Leyyo answers                                                                                                                                                                               | Test        |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| A6 `lines[]` without `@ValidateNested` / `@Type`, a quantity of `"many"`               | 201, the order is placed with `quantity: "many"` and `totalCents: null`                                                                                      | 422 at `$.lines[0].quantity`                                                                                                                                                                | samples-t2  |
| A7 `?inStock=false` with `@Type(() => Boolean)`                                        | 200, the bikes **in** stock (`Boolean('false')` is true)                                                                                                     | 200, the bikes out of stock                                                                                                                                                                 | samples-t3  |
| A7 `?isElectric=false` without a conversion                                            | 400 `isElectric must be a boolean value`                                                                                                                     | 200, the bikes that are not electric                                                                                                                                                        | samples-t4  |
| A8 `{ "nickname": null }` to `nickname?: string`                                       | 200, `nickname` stored as `null`                                                                                                                             | 200, null is no value of `string \| undefined`; the nickname stays                                                                                                                          | samples-t5  |
| A9 a sign-up with `isAdmin: true`                                                      | 201, `isAdmin` dropped (whitelist)                                                                                                                           | 201, `isAdmin` dropped (strip, the default)                                                                                                                                                 | samples-t6  |
| A9 a review with `isVerified: true`                                                    | 201, dropped silently; refusing needs `forbidNonWhitelisted` on the pipe                                                                                     | 422 at `$.isVerified`, `unknown field`, with `@Dto({ extra: 'reject' })` on the DTO                                                                                                         | samples-t7  |
| C1 a body of `[]`, `null` or `"x"` to an all-optional DTO                              | 400 (class-validator: object expected; the JSON parser refuses `null` and strings)                                                                           | 422, one `TypeMismatchError` at `$` (since `@leyyo/server` 2.0.37; 200 and `{}` before)                                                                                                     | samples-t8  |
| A14 `GET /bikes/featured` after `GET /bikes/:id`                                       | 404 `Bike featured not found`                                                                                                                                | 200, the bike of the week                                                                                                                                                                   | samples-t9  |
| A10 a customer record with `passwordHash` returned from the handler                    | 200 with `passwordHash`                                                                                                                                      | 200 without it: `@Output(CustomerDto)` is a whitelist                                                                                                                                       | samples-t10 |
| A11 a branch whose bikes point back to it                                              | 500; log: `TypeError: Converting circular structure to JSON`                                                                                                 | 200 through `@Output(BranchDto)`, the back reference is not declared                                                                                                                        | samples-t11 |
| A11 the same cycle with no answer type (`@Output('unknown')` on Leyyo)                 | 500, as above                                                                                                                                                | 500; log: `leyyo.core.handler.circular-output` at `BranchesController.raw`, with a fix                                                                                                      | samples-t12 |
| A1 a mailer asked for by an interface, or by a class imported with `import type`       | the start fails: `can't resolve dependencies ... (?)`, the argument at index [0] (`Function` for the type-only import)                                       | `@Inject` takes a value, so neither compiles; a key nobody provides fails the start: `No provider for Token(velo.shop.Mailer), required by the @Inject accessor ReceiptsController._mailer` | samples-t13 |
| A21 a WebSocket client without a token, `@UseGuards` on the gateway / `isAuthRequired` | stays connected and receives the broadcast; its guarded message is answered `Internal server error` (an `HttpException` on WebSocket)                        | receives nothing, closed with 1008 `authentication timeout` after 1 s                                                                                                                       | samples-t14 |
| A22 a Kafka event with `quantity: "many"`, hybrid app without `inheritAppConfig`       | the handler gets it unchecked: the global `ValidationPipe` is not applied                                                                                    | `@Input` refuses it: to the dead letters with `dlq-attempts: 1`, `leyyo.core.ValidationError`, never retried                                                                                | samples-t15 |
| A23 a `Correlation-Id` on the request that publishes                                   | the message carries no headers; the consumer's log line has no id                                                                                            | the consumer runs in the call: `asl.correlationId` and its log line carry the id                                                                                                            | samples-t16 |
| A24 a handler that always fails, a good message behind it on the partition             | kafkajs retries it 6 times in the consumer, then the consumer crashes (`KafkaJSNumberOfRetriesExceeded`); the good message is never handled; no dead letters | 4 tries (1 s, 2 s, 4 s), then `.dlq` with `dlq-attempts: 4`; the good message is handled                                                                                                    | samples-t17 |
| A25 a job every 2 s on two replicas, rows into one PostgreSQL table                    | every replica runs every tick: 2 rows per tick                                                                                                               | one replica claims each tick in the scheduler's SQL store: 1 row per tick                                                                                                                   | samples-t18 |
| A28 SIGTERM while a 2 s request runs, a keep-alive client                              | with `enableShutdownHooks()`: the request completes, new connections are refused, the process ends by the signal after Node's 5 s keep-alive timeout         | the request completes, new connections are refused; its answer carries `Connection: close`, so the process exits 0 right after it (after `@leyyo/server` 2.0.39, todo server-370)           | samples-t19 |
| A15 a 401 from the token guard and a 403 from the staff guard, a global interceptor    | the interceptor sees neither; guards run before interceptors                                                                                                 | the default interceptor (`wraps: 'handler'`) sees neither; one with `wraps: 'call'` sees both                                                                                               | samples-t20 |
| A26 one of two in-process event handlers throws                                        | `@nestjs/cqrs` logs it (`has thrown an unhandled exception`); the process stays up, the other handler runs                                                   | `@leyyo/app-events` logs it (`a local event listener failed`); the process stays up, the other listener runs                                                                                | samples-t21 |
| A27 50 orders, each with its customer                                                  | the field resolver runs 50 times: 1 order read + 50 customer reads                                                                                           | the batch field (`isBatch`) runs once: 1 + 1 reads                                                                                                                                          | nvl-t1      |
| A27 the same with the DataLoader recipe                                                | still 50 resolver calls, 1 + 1 reads; the loader is two files of the application and its context wiring                                                      | –                                                                                                                                                                                           | nvl-t2      |
| A27 a staff-only note under a public root, guarded per field                           | the guard of the field resolver never runs: every caller reads the note                                                                                      | `@CanView({ role: ['staff'] })`: `null` with no error for everyone but the staff, under a public root too: no token needed, a refused one is no caller (`ReadCaller`)                       | nvl-t3      |
| A27 the note with `fieldResolverEnhancers: ['guards']`                                 | the guard runs per order: 50 `FORBIDDEN` errors for a customer, the notes for the staff                                                                      | with the field rule the staff reads the note and a customer `null`, no error at all                                                                                                         | nvl-t4      |
| A27 a not-found and an outage in a resolver                                            | nothing is logged for either; both answer `INTERNAL_SERVER_ERROR` (with a stack trace unless `NODE_ENV` is `production` or `test`)                           | the 404 is a `debug` line (`handler refused the call`), the 503 an `error` line (`handler failed`); the 503 answers `Internal error`                                                        | nvl-t5      |

Where NestJS did not show the reported pitfall:

- A7: the default setup does not turn `"false"` into `true`; it refuses it (400). The flip happens
  with the usual fix, `@Type(() => Boolean)` on the field (samples-t3), and with
  `enableImplicitConversion`, which the default setup leaves out.
- A1: NestJS 12 fails the start too, as Leyyo does; its message names the index of the argument,
  not the dependency, and its hint about `import type` shows on the interface case, not on the
  type-only import.
- A11 with no answer type: both answer 500; the difference is the log.
- A21: the guards of a gateway do run for its messages; they do not run for the connection, so
  the claim holds for what a gateway sends (broadcasts), not for what it answers.
- A24: Nest does not lose the message; it retries it inside the consumer, which then crashes, and
  the partition stays stuck behind it. A dead-letter topic is the application's own work.
- A15 holds, and Leyyo's default interceptor behaves as Nest's; the difference is that Leyyo has
  `wraps: 'call'` for an interceptor that must see the guards' errors.
- A27, expected errors in the log (nestjs/graphql#2060): `@nestjs/graphql` 14 logs nothing for a
  `NotFoundException` of a resolver, so the complaint does not hold; it logs nothing for a 5xx
  either, and answers a 404 with the code `INTERNAL_SERVER_ERROR`.

## Lazy loading

One application with five feature areas (rentals, billing, reports, notifications, admin), each
with a controller, a service and a package of its own (luxon, stripe, pdfkit, nodemailer,
exceljs), measured after the start and after a first `GET /reports`. Leyyo three ways: eager
controllers, `@Lazy()` controllers mounted from the records of `leyyo gen`, and units taken
through `lazyEntry`; NestJS twice, with eager feature modules and with `LazyModuleLoader` as its
documentation shows. Built output, ES modules as `nest new` 12 generates them, fresh processes,
the modules counted by the same `module.registerHooks` on every side; every row also bundled into
one file with esbuild. Method, code and what was not measured: `workspaces/lazy/README.md`; run it
with `node workspaces/lazy/commands/lazy.cjs`; every run in `workspaces/lazy/results/`.

Results (2026-12-02): Node.js 26.12.1, macOS arm64, Apple M3 Max; `@leyyo/core` 2.0.140,
`@leyyo/server` 2.0.56, `@nestjs/core` 12.6.3 on Express; 20 runs per row, median (min–max).
Like with like, (Nest − Leyyo) / Nest of the medians, positive when Leyyo is lower; "equal" where
the min–max ranges overlap. The first 200 is from a repeat of the timings on a quieter machine,
where its verdict changed ("Busy against quiet machine" in `workspaces/lazy/README.md`):

| Measure                | Eager: Leyyo / NestJS            | Eager                    | Lazy: `@Lazy()` / `LazyModuleLoader`   | Lazy                     |
| ---------------------- | -------------------------------- | ------------------------ | -------------------------------------- | ------------------------ |
| Modules at start       | 1,125 / 1,791                    | +37%                     | 137 / 849                              | +84%                     |
| First 200 of `/ping`   | 282 (260–303) / 334 (304–363) ms | +16% (+0 to +28)         | 136 (124–146) / 195 (180–217) ms       | +30% (+19 to +43)        |
| First `/reports`       | 5.5 (4.9–6.4) / 6.6 (4.9–9.2) ms | equal (+16%, −30 to +47) | 35.3 (32.8–76.7) / 32.3 (28.3–45.7) ms | equal (−9%, −171 to +28) |
| Heap at start          | 32.5 / 34.8 MB                   | +7%                      | 15.8 / 18.6 MB                         | +15%                     |
| Heap after `/reports`  | 32.9 / 35.2 MB                   | +7%                      | 19.9 / 22.6 MB                         | +12%                     |
| RSS at start           | 163 / 163 MB                     | equal (+0%)              | 118 / 120 MB                           | equal (+2%)              |
| Bundled: first 200     | 205 / 220 ms                     | equal (+7%)              | 171 / 181 ms                           | equal (+6%)              |
| Bundled: heap at start | 22.8 / 26.0 MB                   | +12%                     | 16.0 / 19.1 MB                         | +16%                     |
| Bundled: RSS at start  | 158 / 165 MB                     | +4% (+1 to +9)           | 140 / 148 MB                           | equal (+6%)              |

- On a quiet machine Leyyo starts faster beyond the spread on the plain builds (+16% eager, +30%
  lazy, and so spawn to `/reports`); in the first run, with other builds on the machine, every
  time was equal. The first `/reports` stays equal, with NestJS's median lower on the lazy rows
  (27.9 against 32.3 ms), and the bundled rows stay equal. Both lazy rows keep every area package out of the start, and the
  first report adds the same 53 modules and about 4 MB on both.
- Leyyo is lower beyond the spread only in modules and heap, the framework under the areas (see
  `workspaces/footprint`), not the lazy loading. The units row (`lazyEntry`) measures as the
  `@Lazy()` row.
- With `@Lazy()` the lazy wiring is one decorator per controller (95 lines against 90 eager);
  NestJS's lazy row adds a module per area and a four-line load per handler (85 lines against 60
  eager). Total lines are still higher on Leyyo (95 against 85).

### Where it pays (nvl-68, nvl-76)

Twenty areas, each with a real package (the five above and fifteen lighter ones), and four jobs
(every 10 minutes, hourly, daily, weekly), called slowly: a step curve (the areas 1 to 20 in turn),
a simulated week with a compressed clock, and the rare heavy calls (admin with exceljs, reports
with pdfkit, the weekly export) also in a worker per call: Leyyo's `@Isolated()`, NestJS with a
hand-written `worker_threads` worker and with Piscina (NestJS has nothing of its own). Same
method, 20 runs per row; `@leyyo/scheduler` 2.0.42, Piscina 5.3.2. Method, code, every table and
what was not measured: `workspaces/lazy-curve/README.md`; run it with
`node workspaces/lazy-curve/commands/curve.cjs`; every run in `workspaces/lazy-curve/results/`.

| Areas (modules, heap)                         | Start, first 200       | Step 20        | 1 week of the areas | Weekly call (admin) |
| --------------------------------------------- | ---------------------- | -------------- | ------------------- | ------------------- |
| Leyyo, eager controllers                      | 1,911, 43.0 MB, 475 ms | 1,913, 47.1 MB | 1,913, 47.2 MB      | 14.0 ms             |
| NestJS, eager modules                         | 2,577, 46.3 MB, 625 ms | 2,579, 48.6 MB | 2,579, 49.5 MB      | 13.8 ms             |
| Leyyo, `@Lazy()` controllers                  | 137, 15.9 MB, 163 ms   | 1,914, 47.6 MB | 1,488, 42.3 MB      | 282.2 ms            |
| NestJS, `LazyModuleLoader`                    | 864, 19.0 MB, 260 ms   | 2,599, 49.0 MB | 2,173, 43.5 MB      | 268.0 ms            |
| Leyyo, reports and admin `@Isolated()`        | 137, 15.9 MB, 158 ms   | 1,190, 35.7 MB | 764, 30.4 MB        | 343.7 ms            |
| NestJS, reports and admin in `worker_threads` | 865, 19.0 MB, 276 ms   | 1,916, 37.2 MB | 1,490, 31.7 MB      | 354.4 ms            |
| NestJS, reports and admin in Piscina          | 879, 19.3 MB, 246 ms   | 1,930, 37.5 MB | 1,504, 32.1 MB      | 367.0 ms            |

| Like with like, (Nest − Leyyo) / Nest | Eager      | Lazy: `@Lazy()` | Worker: `worker_threads` | Worker: Piscina |
| ------------------------------------- | ---------- | --------------- | ------------------------ | --------------- |
| First 200 (quiet repeat)              | +15%       | +31%            | +31%                     | +31%            |
| Modules / heap at start               | +26% / +7% | +84% / +16%     | +84% / +16%              | +84% / +17%     |
| Modules / heap at step 20             | +26% / +3% | +26% / +3%      | +38% / +4%               | +38% / +5%      |
| Start plus the 20 first calls (quiet) | equal      | equal           | equal                    | +9%             |
| Modules / heap after a week           | +26% / +5% | +32% / +3%      | +49% / +4%               | +49% / +5%      |
| RSS at every point                    | equal      | equal           | equal                    | equal           |
| The weekly call                       | equal      | equal           | equal                    | equal           |

The jobs: at start the lazy job rows (`@Lazy()`, `scheduler.lazy`, `lazyEntry`) hold 179–183
modules and 16.6–16.8 MB against 871 and 20.0 MB on `@Cron` with `LazyModuleLoader` (+79%,
+16 to +17%), the plain rows 1,164 and 32.5 MB against 1,811 and 35.4 MB (+36%, +8%); after the
week the lazy rows hold what the plain ones hold on both sides (1,167 and 1,817 modules). The
first runs are equal on every pair but two: the synchronous payouts job, 0.0 ms on NestJS against
2.1 ms on Leyyo (eager rows, quiet; 2.4 ms busy), and, in the quiet repeat, reminders on `scheduler.lazy` (13.9
against 16.1 ms). The quiet repeat also puts the start of the lazy and worker job rows +28% on
Leyyo, and the sum of the twenty first calls of the eager areas −69% (42.4 against 71.5 ms, NestJS
ahead); details in "Busy against quiet machine" of `workspaces/lazy-curve/README.md`.

- Lazy loading pays for code a process never or seldom calls, the same on both sides; once
  every area is called the lazy rows hold what the eager ones hold (nvl-t69, nvl-t81, nvl-t71).
- Loaded code is never unloaded on the main thread, on either side (nvl-t69, nvl-t81, nvl-t71). A worker per heavy call
  (`@Isolated()`, `worker_threads`, Piscina) keeps ExcelJS and PDFKit off the main thread on both:
  its modules and heap after the call are those before it (764 against 1,488 modules after the
  week on Leyyo). On Linux an isolated admin call adds to the process's RSS 26–42 MB after the first call and
  27–49 MB after five (medians of 10, glibc and musl, 512 MB and 1 GB; on macOS 30–50 MB, 179 MB
  after five admin calls on Leyyo, 174 and 176 MB on NestJS's workers), and it comes back once the
  process is idle: 10–30 s after the last call
  on Linux, about 60 s on macOS ("RSS on Linux" in `workspaces/lazy-curve/README.md`). Each call pays the worker: about 170 ms
  for admin on Leyyo and 194 ms on NestJS, equal by the ranges.
- `@Isolated()` is one decorator and an `isolated.entry` at the caller, or `@Lazy() @Isolated()`
  on a job (13 lines); NestJS's hand-written worker takes a runner, a worker file and the caller
  (35 lines for the job), Piscina a task file and a pool with `minThreads: 0` (19 lines).

## Where NestJS is ahead or equal

- **C1**, a body that is no object: NestJS refused it from the start; Leyyo read it as `{}` until
  `@leyyo/server` 2.0.37. Since 2.0.37 both refuse it (samples-t8).
- **A9**, unknown fields: `whitelist: true` drops them as Leyyo's strip mode does; Leyyo only adds
  refusing them per DTO (samples-t6, samples-t7).
- **A26**, a failing in-process event handler: `@nestjs/cqrs` 12 catches and logs it, and the other
  handlers run, as `@leyyo/app-events` does (samples-t21).
- **A28**, graceful shutdown: both drain well. NestJS with `enableShutdownHooks()` ends at Node's
  keep-alive timeout (about 5 s after the signal); Leyyo closes the kept-alive connection with the
  answer and exits 0 about 2 s after it. Until the fix of server-370 Leyyo waited for that
  connection its whole drain time and exited 1 (samples-t19).
- **A27**, a field rule under a public root: a NestJS guard per field (with `fieldResolverEnhancers`)
  lets the staff read the note through any root. Leyyo's `@CanView` hid it from the staff too under
  a public root, whose operation does not run the app's security, until graphql-210 (2026-11-26):
  `ReadCaller` of `@leyyo/security` now reads the caller of a public call that sends credentials,
  so both give the staff the note, and Leyyo with no error for anyone (nvl-t3, nvl-t4).
- **Lazy loading** (2026-12-02, nvl-9, nvl-88): on a quiet machine the start is lower on Leyyo
  beyond the spread (plain builds); everything else is equal by the overlap rule, bundled starts
  too. The first `/reports` has a lower median on NestJS's lazy row (27.9 against 32.3 ms quiet;
  bundled 16.6 against 19.3 ms) and so has the bundled eager one (5.0 against 5.5 ms);
  RSS is equal on the plain builds (nvl-t10 to nvl-t12, nvl-t79, nvl-t80, `workspaces/lazy`).
- **Where lazy loading pays** (2026-12-02, nvl-68, nvl-76, nvl-88): on a quiet machine the start
  is lower on Leyyo beyond the spread on every pair but the eager jobs; the twenty first calls,
  the weekly call, the heavy calls and the first job runs are equal, with lower NestJS medians for
  the sum of the first calls of the lazy rows, every first run of the lazy jobs and the first
  heavy call on the main thread. NestJS is ahead beyond the spread in four places: the sum of the
  twenty first calls on the eager rows (42.4 against 71.5 ms, −69%, quiet), the first reminders run on
  `scheduler.lazy` (13.9 against 16.1 ms, −16%, quiet), the first run of the synchronous payouts
  job on the eager rows (0.0 against 2.1 ms quiet, 2.4 ms busy) and the RSS after a day of the areas on the unit row
  (161 against 181 MB, −12%). RSS is equal almost everywhere; with a worker per call it comes back on both sides once the
  process is idle (10–30 s on Linux), and 60 s after the calls Leyyo's isolated row is lower than
  NestJS's workers on seven of eight Linux pairs (+3% to +11%, partly its 2–3 MB lower start; equal
  on glibc 512 MB against `worker_threads`); the workers cost the same per call (nvl-t69 to nvl-t74, nvl-t81 to nvl-t87,
  `workspaces/lazy-curve`).

## Test ids

The scenarios keep the ids they had in leyyo/samples-mono, where they started as the sample
05.1 nest-pitfalls; numbers never change. New scenarios take `nvl-t` ids from the counter of the
key `nvl` (`node commands/next-id.cjs nvl N --kind t` in leyyo/common-mono).

| Ids                        | Workspace                  |
| -------------------------- | -------------------------- |
| samples-t1 to samples-t8   | `workspaces/validation`    |
| samples-t9 to samples-t12  | `workspaces/output-routes` |
| samples-t13                | `workspaces/di`            |
| samples-t14                | `workspaces/websocket`     |
| samples-t15 to samples-t17 | `workspaces/messaging`     |
| samples-t18                | `workspaces/cron`          |
| samples-t19                | `workspaces/shutdown`      |
| samples-t20                | `workspaces/interceptor`   |
| samples-t21                | `workspaces/cqrs`          |
| nvl-t1 to nvl-t5           | `workspaces/graphql`       |
| nvl-t10 to nvl-t12         | `workspaces/lazy`          |
| nvl-t69 to nvl-t74         | `workspaces/lazy-curve`    |
| nvl-t79, nvl-t80           | `workspaces/lazy`          |
| nvl-t81 to nvl-t87         | `workspaces/lazy-curve`    |

## Continuous integration

`.github/workflows/scenarios.yml` runs every topic against the newest NestJS 12.x (`npm update`
inside the ranges, so a fix in NestJS turns its row red), with Kafka and PostgreSQL as service
containers. It is started by hand only (`workflow_dispatch`) for now: the `@leyyo` packages come
from a private registry that GitHub's runners cannot reach. Once a reachable registry serves them,
set the variable `LEYYO_REGISTRY_URL` and the secret `LEYYO_REGISTRY_TOKEN` and turn on the
weekly schedule and the push trigger written in the workflow.

## A result looks wrong?

Open an issue with the scenario's id and what you expected. If NestJS or Leyyo is set up in a way
its documentation does not recommend, or a pitfall is shown in a way a normal team would not hit,
that is a bug of this repository, and the test changes.

## Commands

```sh
npm install      # the @leyyo packages come from the registry of @leyyo:registry
npm test         # every topic's scenarios
npm run check    # x:type, lint, format, knip, test
npm run fix      # format and lint fixes
```
