# The database down

What an application does when its database is not there, on NestJS 12 and on Leyyo (nvl-57): down
at start, coming up later, going away under a running application, answering slowly, and a
shutdown while it is down. Does the process come up, what do liveness and readiness answer, what
does a route that needs the database answer and one that does not, and does it recover without a
restart? Each application is built with its own compiler settings and started from `dist/` as a
process of its own; the suite asserts how the process ended, what it answered and what it logged.

```sh
export SQL_POSTGRES_HOST=127.0.0.1 SQL_POSTGRES_PORT=35432 SQL_POSTGRES_DATABASE=leyyo_test
export SQL_POSTGRES_USER=... SQL_POSTGRES_PASSWORD=...
npm test -w @leyyo/nest-vs-leyyo-db-down
```

It needs the container `ly-postgres` of the leyyo catalog; without `SQL_POSTGRES_HOST` every test
is skipped. The suite does not touch the container: every scenario has a TCP proxy of its own
between the application and PostgreSQL (`suite/test/database-proxy.ts`, a `node:net` server in
the suite's process on a free port). Closed, the proxy refuses new connections and cuts the open
ones; with a delay, every packet to the database waits. Each test file creates a schema of its own
(`nvl_db_down_start`, `nvl_db_down_running`) with one table of two bikes, hands its name to the
applications as `SAMPLE_SCHEMA`, and drops it at its end. No credential is in the
repository.

Tested (2026-12-04, macOS): Node.js 26.12.1, TypeScript 6.0.3, PostgreSQL 16.15, pg 8.23.1;
`@nestjs/core` and `@nestjs/common` 12.6.3 on Express, `@nestjs/typeorm` 12.0.3 with TypeORM 1.1.4,
`@nestjs/terminus` 12.2.0, Prisma 7.10.1 (`prisma`, `@prisma/client`, `@prisma/adapter-pg`);
`@leyyo/core` 2.0.165, `@leyyo/server` 2.0.75 on `@leyyo/server-node` 2.0.22, `@leyyo/sql` 2.0.37
with `@leyyo/sql-postgres` 2.0.31, `@leyyo/app-infra` 2.0.30.

## The rows

Both sides have `GET /bikes` and `GET /bikes/count` (a statement of two seconds), which need the
database, and `GET /about`, which does not.

| Row                            | Entry point and settings                        | What is written for health                                                                                                         |
| ------------------------------ | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| NestJS, TypeORM                | `nest` `main`                                   | `TerminusModule`, a `HealthController` with `TypeOrmHealthIndicator.pingCheck('database')` as the "Health checks" page writes it   |
| NestJS, `manualInitialization` | `nest` `main`, `DATABASE_MANUAL_INITIALIZATION` | the same; `manualInitialization: true` of `TypeOrmModule.forRoot`, the option of `@nestjs/typeorm` that skips the connect at start |
| NestJS, Prisma (extra)         | `nest` `prisma.main`                            | `TerminusModule`, a `HealthController` with `PrismaHealthIndicator.pingCheck('database', prisma)`                                  |
| Leyyo, defaults                | `leyyo` `main`                                  | `import '@leyyo/app-infra'`; `@leyyo/sql` registers the check of its connection itself                                             |
| Leyyo, critical                | `leyyo` `main`, `INFRA_CRITICAL_REQUIRED=true`  | the same; a config key                                                                                                             |
| Leyyo, eager                   | `leyyo` `main`, `SQL_POSTGRES_EAGER=true`       | the same; a config key                                                                                                             |
| Leyyo, optional and eager      | `leyyo` `optional.main`, `SQL_POSTGRES_EAGER`   | the same, and `.optional()` on the connection                                                                                      |
| not wired, both                | `nest` `bare.main`, `leyyo` `bare.main`         | nothing: no `TerminusModule`, no import of `@leyyo/app-infra`                                                                      |

TypeORM is the default row of NestJS (the "Database" page); Prisma is the recipe of the same
documentation and a row of its own. The probes are `GET /health` (readiness) and
`GET /health/live` (a health check with no indicator) on NestJS, `GET /infra/ready`,
`/infra/live` and `/infra/startup` on Leyyo. NestJS runs with `enableShutdownHooks()`.

The Leyyo applications of the suite run with `INFRA_DRAIN_DELAY_MS=0` so a scenario ends quickly,
except the shutdown scenario (nvl-t698), which runs on the default of 5 s.

## The database down at start

| Row                            | The process                                                     | Liveness             | Readiness                               | `GET /about`       | `GET /bikes`       | Test     |
| ------------------------------ | --------------------------------------------------------------- | -------------------- | --------------------------------------- | ------------------ | ------------------ | -------- |
| NestJS, TypeORM, defaults      | listens on nothing; 10 tries 3 s apart (27 s), then exit code 1 | connection refused   | connection refused                      | connection refused | connection refused | nvl-t682 |
| NestJS, `manualInitialization` | starts                                                          | 200                  | 503, `Driver not Connected`             | 200                | 500                | nvl-t686 |
| NestJS, Prisma (extra)         | starts                                                          | no route in this row | 503, `Can't reach database server at …` | 200                | 500                | nvl-t700 |
| Leyyo, defaults                | starts; `connection left for its first use`                     | 200 `UP`             | 200 `UP`, then 200 `DEGRADED`           | 200                | 503                | nvl-t687 |
| Leyyo, critical                | starts                                                          | 200 `UP`             | 200 `UP`, then 503 `DOWN`               | 200                | 503                | nvl-t689 |
| Leyyo, eager                   | exit code 1 on the first try, no retry                          | nothing listens      | nothing listens                         | nothing listens    | nothing listens    | nvl-t690 |
| Leyyo, optional and eager      | starts; `connection down` with `required: false`                | 200 `UP`             | 200 `DEGRADED`                          | 200                | 503                | nvl-t691 |

The messages:

- **NestJS, TypeORM.** Ten lines `ERROR [TypeOrmModule] Unable to connect to the database.
Retrying (1)...` to `(10)`, each with `Error: connect ECONNREFUSED 127.0.0.1:{port}`, then
  `ERROR [ExceptionHandler] Error: connect ECONNREFUSED 127.0.0.1:{port}` and exit code 1
  (nvl-t682). `retryAttempts` is 10 and `retryDelay` 3000 ms by default
  (`handleRetry(retryAttempts = 10, retryDelay = 3000, …)` of `@nestjs/typeorm`); the tenth failure
  ends the start, so the full wait is nine delays, 27 s, and the test ran it with the defaults.
  With `retryAttempts: 3` and `retryDelay: 200` it is three tries and exit code 1 (nvl-t683).
  `app.listen()` comes after the module, so there is no port for a probe during the wait: a
  Kubernetes `livenessProbe` or `startupProbe` gets a refused connection for those 27 s.
- **NestJS, SIGTERM during the wait.** The process ends by the signal at once, with the signal
  `SIGTERM` and no exit code (nvl-t685); `enableShutdownHooks()` is called after the module
  has connected.
- **NestJS, `manualInitialization: true`.** The process starts; `GET /health` is 503 with
  `{"database":{"message":"Driver not Connected","status":"down"}}`, `GET /bikes` is 500 and the
  log has `EntityMetadataNotFoundError: No metadata for "Bike" was found.` (nvl-t686). The option's
  own comment says that `DataSource.initialize` and its retries are then the application's.
- **NestJS, Prisma.** The client connects on its first query, so the process starts; `GET /health`
  is 503 with `Raw query failed. … Can't reach database server at 127.0.0.1:{port}`, `GET /bikes`
  is 500 with `PrismaClientKnownRequestError` in the log (nvl-t700).
- **Leyyo, defaults.** The connection opens on its first statement, so nothing of the start
  touches the database: the process starts, logs `connection left for its first use`, and
  `/infra/ready` answers `{"status":"UP"}` while the database is down, since the check of a
  connection that has not opened does not run (nvl-t687). `GET /bikes` is 503 with
  `{"name":"leyyo.core.ServiceUnavailableError","message":"Service unavailable","params":{},"status":503,…}`
  (since `@leyyo/core` 2.0.165; `leyyo.core.InternalError`, "Internal error" up to 2.0.164); the
  log has `handler failed` with `leyyo.sql.SqlUnavailableError`, `SQL database main is unavailable
(connect)` and `Caused by: Error: connect ECONNREFUSED 127.0.0.1:{port}`. After that failed
  statement the readiness is `{"status":"DEGRADED"}` with 200 (nvl-t687), or
  `{"status":"DOWN"}` with 503 under `INFRA_CRITICAL_REQUIRED=true` (nvl-t689).
- **Leyyo, eager.** One line `application start failed` with `leyyo.core.LifecycleHookError`,
  `bootstrap hook SqlHost.connect failed`, `Caused by: SqlUnavailableError: SQL database main is
unavailable (connect)`, `Caused by: Error: connect ECONNREFUSED 127.0.0.1:{port}`; exit code 1,
  with no second try (nvl-t690). A restart policy does the retrying.
- **Leyyo, optional and eager.** The process starts, logs `connection down` with
  `"required":false`, and `/infra/ready` is `{"status":"DEGRADED"}` with 200 from the first probe
  (nvl-t691).

## The database comes up

| Row                            | Without a restart                                                                                                                                                                                 | Test     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| NestJS, TypeORM                | only while the module still retries (run with `retryDelay: 500`): the same process starts to listen, `/health` 200                                                                                | nvl-t684 |
| NestJS, TypeORM, after exit 1  | no process is left: the restart policy starts a new one                                                                                                                                           | nvl-t682 |
| NestJS, `manualInitialization` | no: `/health` stays 503 and `/bikes` 500 for the 8 s the test watches; nobody calls `DataSource.initialize()`                                                                                     | nvl-t686 |
| NestJS, Prisma (extra)         | yes: the next `/health` is 200 and `/bikes` answers                                                                                                                                               | nvl-t700 |
| Leyyo, defaults                | yes: `DEGRADED` while the database is down; once it is up the connection is opened in the background (`connection back`) and readiness turns `UP` with no statement (since `@leyyo/core` 2.0.163) | nvl-t688 |
| Leyyo, critical                | yes: 503 `DOWN` while the database is down; once it is up readiness turns 200 `UP` with no statement (since `@leyyo/core` 2.0.163)                                                                | nvl-t689 |
| Leyyo, optional and eager      | yes: the connection is opened again in the background (`connection back`), readiness turns `UP` with no statement                                                                                 | nvl-t691 |

**The Leyyo rows that changed** are "defaults" and "critical" (nvl-t688, nvl-t689). Up to
`@leyyo/core` 2.0.162, when the first open of a required connection had failed, its health check
answered `DOWN` without trying the database until some statement opened it; with
`INFRA_CRITICAL_REQUIRED=true` that was a 503 which a pod without requests did not leave (watched
by hand for two minutes then). Since 2.0.163 a required connection that the health check marked
down while it never opened is tried again in the background, as an optional one is (the README of
`@leyyo/core`: 1 s, doubling up to 30 s, with jitter): the tests keep the database down for 8 s
(readiness stays `DEGRADED`, or 503 `DOWN`), open it and send no statement; the log gets
`connection opened on its first use` and `connection back`, the proxy counts one connection, and
readiness is 200 `UP`. The background tries start with the failed health check, so a process
nobody probes still opens the connection on its next statement only.

## The database goes away under a running application

The application has answered `GET /bikes` once; then the proxy closes half a second into
`GET /bikes/count`, and opens again later.

| Step                            | NestJS, TypeORM (nvl-t692)                                                                                                                | Leyyo, defaults (nvl-t693)                                                                        | Leyyo, critical (nvl-t694) |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------------- |
| the statement in flight         | 500 `{"statusCode":500,"message":"Internal server error"}`; log `QueryFailedError: Connection terminated unexpectedly`                    | 503 `leyyo.core.ServiceUnavailableError`; log `A PostgreSQL connection failed`, `connection down` | 503                        |
| the next `GET /bikes`           | 500                                                                                                                                       | 503                                                                                               | 503                        |
| readiness                       | 503 `{"status":"error","error":{"database":{"status":"down","message":"connect ECONNREFUSED 127.0.0.1:{port}","code":"ECONNREFUSED"}},…}` | 200 `{"status":"DEGRADED"}`                                                                       | 503 `{"status":"DOWN"}`    |
| liveness                        | 200                                                                                                                                       | 200 `{"status":"UP"}`                                                                             | 200 `{"status":"UP"}`      |
| `GET /about`                    | 200                                                                                                                                       | 200                                                                                               | 200                        |
| the database back: readiness    | 200, on the next probe                                                                                                                    | 200 `UP` on its own probe, no statement sent; log `connection back`                               | 200 `UP` on its own probe  |
| the database back: `GET /bikes` | 200                                                                                                                                       | 200                                                                                               | 200                        |

- Both pools recover without a restart: each opens new connections for the next statement
  (nvl-t692, nvl-t693).
- A caller of NestJS cannot tell a database that is down from a bug: 500 for both. Leyyo answers
  503, and since `@leyyo/core` 2.0.165 the name in its body is
  `leyyo.core.ServiceUnavailableError` ("Service unavailable"; up to 2.0.164 it was
  `leyyo.core.InternalError`, the name of a bug), so a client can decide about a retry by the name
  as well as by the status. Which dependency is down is not in the body: the class
  `SqlUnavailableError` is in the log only (nvl-t687, nvl-t693).
- The 503 of `@nestjs/terminus` carries the message of the driver, with the host and the port of
  the database, to every caller of `/health` (nvl-t692). Leyyo's probe answers the status and
  nothing else, and writes the error of the check to the log (`a health check failed`, `check:
sql-main`; nvl-t693).
- Leyyo's default readiness stays 200 while the database is away (`DEGRADED`): the pod keeps
  getting requests and answers 503 on its database routes. `INFRA_CRITICAL_REQUIRED=true` makes it
  503 (nvl-t694), which is what the `pingCheck` of NestJS does from the start.

## A slow database

| Row             | The proxy delays | Readiness                                                                                            | Liveness | A statement meanwhile | Fast again | Test     |
| --------------- | ---------------- | ---------------------------------------------------------------------------------------------------- | -------- | --------------------- | ---------- | -------- |
| NestJS, TypeORM | 1.5 s            | 503, `timeout of 1000ms exceeded` (the default `timeout` of `pingCheck`)                             | 200      | 200                   | 200        | nvl-t695 |
| Leyyo, defaults | 3 s              | 200 `DEGRADED`; log `Health check sql-main did not finish within 2000 ms` (`INFRA_CHECK_TIMEOUT_MS`) | 200 `UP` | 200                   | 200 `UP`   | nvl-t696 |
| Leyyo, critical | 3 s              | 503 `DOWN`                                                                                           | 200 `UP` | 200                   | 200 `UP`   | nvl-t696 |

Both checks have a time limit of their own by default, both answer within it, and on neither side
does a check that ran out of time take the connection away from the statements.

## A shutdown while the database is down

| Row             | After SIGTERM                                                                                                                      | Test     |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------- |
| NestJS, TypeORM | nothing more is logged and the process ends with the signal `SIGTERM`, as it does with the database up                             | nvl-t697 |
| Leyyo, defaults | `shutting down`, readiness 503 during the drain delay (5 s), `application stopped` with `"failed":0`, no `error` line, exit code 0 | nvl-t698 |

Neither side hangs on a database it cannot reach. The exit of each side with the database up is
A28 of `workspaces/shutdown`.

## Readiness not wired, or wired half

| What is left out                                                    | NestJS                                                                                     | Leyyo                                                                                                            | Test               |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | ------------------ |
| the health package (`TerminusModule` / `import '@leyyo/app-infra'`) | `/health` is 404; the application serves and fails its database route                      | `/infra/ready` and `/infra/live` are 404; the application serves and fails its database route                    | nvl-t699           |
| the check of the database in the readiness                          | 200 while the database is down: `/health/live`, a health check with no indicator, shows it | cannot be left out: `@leyyo/sql` registers the check of every connection                                         | nvl-t692, nvl-t687 |
| making the check count                                              | nothing to do: a failing indicator is a 503                                                | `INFRA_CRITICAL_REQUIRED=true`; without it a database that is down is `DEGRADED` with 200                        | nvl-t693, nvl-t694 |
| opening the connection before the first request                     | nothing to do: the module connects at start                                                | `SQL_POSTGRES_EAGER=true` (and `.optional()` to start without it); without it readiness is `UP` before first use | nvl-t687, nvl-t691 |

A 404 on a probe is loud on both sides: Kubernetes takes the pod for not ready. What stays quiet:

- **NestJS:** a dependency whose indicator is not in the list of `health.check([...])`. Every
  database, broker or cache is a line somebody writes; one that is missing is a 200.
- **Leyyo:** with the defaults a pod is ready (200) before its first statement whatever the
  database does (nvl-t687), and stays ready (200, `DEGRADED`) after it failed. A wrong password
  shows on the first request, not at the start.

## Code counted

Lines without blank lines and comments.

| Row                    | The application     | For health                                                                                                                                    |
| ---------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| NestJS, TypeORM        | 10 files, 140 lines | 3 files, 37 lines: `health.controller.ts` (24, of them 5 for liveness), `health.module.ts` (8), `app.module.ts` that joins it to the shop (5) |
| NestJS, Prisma (extra) | 8 files, 101 lines  | 1 file and 2 lines, 23 lines: `prisma/health.controller.ts` (21), `TerminusModule` in the module (2)                                          |
| Leyyo, defaults        | 10 files, 115 lines | 1 line: `import '@leyyo/app-infra';` in `main.ts`                                                                                             |
| Leyyo, critical, eager | the same            | the same line and a config key each                                                                                                           |
| Leyyo, optional        | the same            | the same line and `.optional()` in the setup of the connection                                                                                |

The NestJS rows call the shared `bootstrap` of `workspaces/shared` (17 lines, not counted);
`database.ts` of the NestJS application (21 lines, counted) holds 13 lines that only read the
suite's settings for `retryAttempts`, `retryDelay` and `manualInitialization`. The Prisma row
includes `prisma/schema.prisma` (14 lines) and not the generated client. The Leyyo application
includes 28 lines for the server and its port and writes its two statements as SQL.

A second dependency (a cache, a broker) is one more indicator line and its provider on NestJS; on
Leyyo its driver package registers the check.

## Where NestJS is ahead or equal

- **Ahead: readiness tells the truth from the first probe.** Once a NestJS application listens,
  `pingCheck` asks the database on every probe: 503 when it is down, 200 when it is back, with no
  state in between (nvl-t692, nvl-t684, nvl-t700). Leyyo's default readiness is `UP` with the
  database down until a statement has failed (nvl-t687) and 200 `DEGRADED` after it.
- **Ahead: waiting for a database that is late.** `TypeOrmModule` retries for 27 s by default and
  starts if the database comes up meanwhile (nvl-t682, nvl-t684). Leyyo's eager connection fails
  the start on the first refused connection (nvl-t690); waiting is `.optional()` or the restart
  policy.
- **Ahead: a wrong setup shows at start.** The TypeORM row does not listen before it has
  connected (nvl-t682); Leyyo's default row finds a database it cannot reach on its first request
  (nvl-t687).
- **Equal: readiness recovers on its own in every row that starts** (nvl-t684, nvl-t700,
  nvl-t688, nvl-t689, nvl-t691). NestJS was ahead up to `@leyyo/core` 2.0.162, where Leyyo's did
  not recover after a failed first open of a required connection until a statement ran; since
  2.0.163 the connection is tried again in the background. The NestJS row with
  `manualInitialization` does not recover (nvl-t686).
- **Equal: the database going away under a running application.** Both keep serving the routes
  that need no database, fail the others at once, recover the pool and the readiness without a
  restart (nvl-t692, nvl-t693).
- **Equal: a slow database.** Both checks have a default time limit and report within it
  (nvl-t695, nvl-t696).
- **Equal: the shutdown while the database is down.** Both end cleanly (nvl-t697, nvl-t698).
- **Equal: a probe that is not wired is a 404** (nvl-t699).
- **Equal with Prisma: starting without the database.** The Prisma row starts, reports 503 and
  recovers with no code for it (nvl-t700), like Leyyo's optional row (nvl-t691).

Where Leyyo is ahead: the process comes up without its database with no code (nvl-t687, nvl-t691)
where the TypeORM row has no listener for 27 s and then exits (nvl-t682); liveness answers during
that time; a database that is down is a 503 named `leyyo.core.ServiceUnavailableError` to the caller, not a
500 (nvl-t687, nvl-t693); the probe's
answer names no host (nvl-t693); and health is one import against 37 lines.

## Findings against Leyyo

1. **Fixed in `@leyyo/core` 2.0.163: a required connection whose first open failed is tried again
   in the background** once its health check has marked it down, and readiness recovers with no
   statement (nvl-t688, nvl-t689). Up to 2.0.162 it was reported `DOWN` without being tried until
   a statement opened it; with `INFRA_CRITICAL_REQUIRED=true` that was a readiness of 503
   `{"status":"DOWN"}` with the database up, which a pod without requests did not leave (watched
   by hand for two minutes then).
2. **Readiness is `UP` with the database down before the first statement**, critical or not
   (nvl-t687, nvl-t689). It is documented ("a connection that has not opened yet is `UP` (idle)
   without a ping"); the report for the holder of the metrics credentials shows
   `"details":{"connection":"idle"}`, the probe's answer does not.
3. **The default readiness stays 200 while the database is down** (`DEGRADED`, nvl-t693); it is
   documented and `INFRA_CRITICAL_REQUIRED=true` changes it.
4. **An eager connection has no retry at start** (nvl-t690): one refused connection is exit
   code 1.
5. **Fixed in `@leyyo/core` 2.0.165: the 503 of a database that is down is named
   `leyyo.core.ServiceUnavailableError`, "Service unavailable"** (nvl-t687, nvl-t693, nvl-t698,
   nvl-t699), also under `DEPLOY_ENV=development` (seen by hand). Up to 2.0.164 it was
   `leyyo.core.InternalError`, "Internal error": the status told the caller, the body did not.
   The body still does not say which dependency is down; `leyyo.sql.SqlUnavailableError` is in the
   log only.

## Not measured

- **A wrong password or a missing database** instead of a refused connection: `toRetry` of
  `@nestjs/typeorm` and the error classes of `@leyyo/sql` may treat them differently. Not run.
- **A proxy that accepts and then says nothing at start** (a connect that hangs): only the refused
  connection and the delay were run; `connectTimeoutMs` of `@leyyo/sql-postgres` (10 s) and
  `connectTimeoutMS` of TypeORM were not.
- **Kubernetes itself**: what a Service does with a 503 is described, not run.
- **How long the background tries of Leyyo take after a long outage**: the README says the wait
  doubles up to 30 s; the tests keep the database down for 8 s and saw readiness back within a
  few seconds of its return.
- **A statement in flight in a transaction**, and what each pool does with a half-open connection
  (a database that stops answering without closing): the proxy cuts the connections.
- **The other health indicators of `@nestjs/terminus`** (`MikroOrmHealthIndicator`,
  `SequelizeHealthIndicator`, `MongooseHealthIndicator`) and `gracefulShutdownTimeoutMs` of
  `TerminusModule.forRoot`. Read, not run.
- **The 5 s drain delay of Leyyo against a real load balancer**; only that readiness is 503 during
  it (nvl-t698).
