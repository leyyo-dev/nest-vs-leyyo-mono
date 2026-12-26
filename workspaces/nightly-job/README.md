# A nightly job across pods

A job every night at 02:00 that must run once, whatever the number of pods, on NestJS 12 and on
Leyyo (nvl-46): the sales report of Velo, by the clock of the shop (Europe/Istanbul). Each entry
is built with its own compiler settings and started from `dist/` as processes of their own, the
pods, and the suite reads what they wrote into a real PostgreSQL.

`workspaces/cron` already measured the starting point: a `@Cron` job runs on every replica, a
Leyyo job with the scheduler's shared store on one (samples-t18). This topic measures what comes
after it: the time zone and the clock change, what a NestJS team adds to get one run, a pod that
dies in the run, a night missed while every pod was down, a run longer than its interval, what is
kept and logged, and what goes wrong without a word when a step is forgotten.

```sh
SQL_POSTGRES_HOST=127.0.0.1 SQL_POSTGRES_PORT=35432 SQL_POSTGRES_DATABASE=... SQL_POSTGRES_USER=... \
  SQL_POSTGRES_PASSWORD=... npm test -w @leyyo/nest-vs-leyyo-nightly-job
```

It needs the container `ly-postgres` of the leyyo catalog; without `SQL_POSTGRES_HOST` every test
is skipped. Every table and schema of a run is named `nightly_job_{run}_…` (the rows of the report,
the claims of Nest's lock, the records of Leyyo's scheduler through `RECORD_TABLE_PREFIX`, the
schema of pg-boss) and dropped at the end. No credential is in the repository.

Tested (2026-12-04, macOS): Node.js 24.22.1, TypeScript 6.0.3, PostgreSQL 16.15, pg 8.23.1;
`@nestjs/core` and `@nestjs/common` 12.6.3 on Express, `@nestjs/schedule` 12.0.4 (cron 4.4.0),
`@nestjs/typeorm` 12.0.3 with TypeORM 1.1.4, pg-boss 12.40.1 through `@wavezync/nestjs-pgboss`
7.0.2; `@leyyo/core` 2.0.167, `@leyyo/server` 2.0.77 on `@leyyo/server-node` 2.0.22,
`@leyyo/scheduler` 2.0.55, `@leyyo/scheduler-croner` 2.0.17 (croner 11.0.1),
`@leyyo/scheduler-records` 2.0.9, `@leyyo/lock` 0.1.7 with `@leyyo/lock-records` 0.1.7,
`@leyyo/entity` 2.0.73, `@leyyo/entity-records` 2.0.9, `@leyyo/entity-postgres` 2.0.28,
`@leyyo/sql` 2.0.37 with `@leyyo/sql-postgres` 2.0.31. The rows that changed since the first
measurement (`@leyyo/scheduler` 2.0.42 with `@leyyo/scheduler-records` 2.0.0, 2026-12-03) say so.
Re-run (2026-12-07) after the record stores moved out of `@leyyo/entity`: `@leyyo/record` 0.1.2 with `@leyyo/record-postgres` 0.1.0 in place of `@leyyo/entity-records`
and `@leyyo/entity-postgres`, `@leyyo/entity` 2.0.75, `@leyyo/scheduler` 2.0.58,
`@leyyo/scheduler-croner` 2.0.22, `@leyyo/scheduler-records` 2.0.13, `@leyyo/lock` 2.0.1 with
`@leyyo/lock-records` 0.1.10; every test passed as before.
Re-run (2026-12-11) on the store convention `{Area}{Backend}.create().configure().attach()`:
`@leyyo/core` 2.0.191, `@leyyo/server` 2.0.94 on `@leyyo/server-node` 2.0.26, `@leyyo/scheduler`
2.0.62, `@leyyo/scheduler-croner` 2.0.24, `@leyyo/scheduler-records` 2.0.17, `@leyyo/lock` 2.0.4
with `@leyyo/lock-records` 0.1.12, `@leyyo/record` 0.1.4, `@leyyo/sql` 2.0.41 with
`@leyyo/sql-postgres` 2.0.33. The five entries with a store no longer compiled and were moved to
`SchedulerRecords` and `LockRecords`; nvl-t585, nvl-t586 and nvl-t597 assert what changed: a
forgotten shared store warns under test and is refused elsewhere, and the fixes of the errors
name the new lines.
Re-run the same day on `@leyyo/core` 2.0.195, `@leyyo/server` 2.0.96 on `@leyyo/server-node`
2.0.27, `@leyyo/scheduler` 2.0.63 and `@leyyo/record` 0.1.5 (the other packages as above): the
warning of a stated memory reason and the fix of the forgotten lock store read differently
(nvl-t585, nvl-t597, both asserted in full), and nvl-t586 gained the case of a stated reason.
Re-run (2026-12-12) on `@leyyo/core` 2.0.216, `@leyyo/server` 2.0.105, `@leyyo/scheduler` 2.0.66,
`@leyyo/lock` 2.0.5 and `@leyyo/entity` 2.0.97: the fix of the refused memory store leads with the
one line for a single pod (nvl-t585).
The row on the official package (2026-12-25, nvl-1065; `official/nest`, a workspace of its own):
`@nestjs/core` and `@nestjs/common` 12.7.6, `@nestjs/schedule` 12.0.5, `@nestjs/locks` 1.0.1,
`@nestjs/typeorm` 12.0.4 with TypeORM 1.1.4, pg 8.23.1, PostgreSQL 16; nvl-t1113 to nvl-t1117, in
`suite/test/official.test.ts`, the Leyyo side as above (section "On `@nestjs/locks`, the official
package" below).

## How a night is measured

Nobody waits for 02:00. Both jobs take their pattern from `SAMPLE_PATTERN` (`0 2 * * *` without
it), and each scenario sets it to a time five seconds ahead on the clock of Europe/Istanbul, e.g.
`18 45 21 * * *`: still one time a day in the time zone of the job. Three scenarios need more than
one night in a test (a missed night, a long run, the night after a dead pod); there a job every
two to four seconds stands for the nights. A run writes a row when it starts (`framework`, `pid`,
`night`, `trigger`) and the end time when it ends, so a run that never ended shows.

## The job, as each side documents it

```ts
// NestJS: nest/src/nightly-report.job.ts
@Cron(SAMPLE.pattern, { name: 'nightly-report', timeZone: 'Europe/Istanbul' })
async run(): Promise<void> {
  await this.report.write(this.report.night());
}
```

```ts
// Leyyo: leyyo/src/nightly-report.scheduler.ts
@Scheduler({
  pattern: () => config.get(SampleConfig).pattern,
  timezone: 'Europe/Istanbul',
  description: 'the nightly sales report',
})
export class NightlyReportScheduler extends BaseScheduler<{ pid: number }> {
  override async run(ctx: SchedulerContext): Promise<{ pid: number }> {
    await this._writer.write(ctx);
    return { pid: process.pid };
  }
}
```

`@Cron` hands its method nothing, so the NestJS job works out which night it is from the clock
(`ReportService.night()`); Leyyo gives the planned time as `ctx.scheduledAt`.

The set-up of the Leyyo job for more than one pod, `leyyo/src/main.ts`, as the READMEs of
`@leyyo/scheduler` and `@leyyo/scheduler-records` give it:

```ts
const database = SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach();
PostgresRecordStore.create('main').database(database).attach();
LockRecords.create().configure({ store: 'main' }).attach();
SchedulerRecords.create().configure({ store: 'main', shouldCreateCollections: true }).attach();
CronerProvider.create().attach();
```

The line `LockRecords...attach()` and its import are there since `@leyyo/scheduler-records` 2.0.6:
the store keeps no overlap itself, and a job that must not overlap (every job without
`canOverlap: true`) holds a lock of `@leyyo/lock` in the lock store the application attaches.
Until `@leyyo/scheduler` 2.0.58 the same set-up was `locks.use(recordsLockStore({ store }))` and
`.scheduler({ store: recordsSchedulerStore({ ... }) })` on the provider; both are gone without a
deprecation, so the entries of this topic did not compile after the update (four errors of `tsc`
per entry) until they were rewritten.

The suite starts the pods under `NODE_ENV=test` with no `DEPLOY_ENV`, where Leyyo makes the
collections of its stores at start. As production (`DEPLOY_ENV=production`) the same `main.ts`
on an empty database stops at start with `leyyo.record.missing-collection` for the table of the
lock store, `lock_leases` (seen by hand on `@leyyo/record` 0.1.5, not a test):
`shouldCreateCollections` is an option of `SchedulerRecords`, and `LockRecords` has none. The fix
of the error names the documented production path, `Run leyyo run core.schema (its step
records.lock.main) against this database before starting the service, or set
SCHEMA_ON_START=true`, and notes that a store with the option `shouldCreateCollections` makes its
own collections in development and tests. With `SCHEMA_ON_START=true` the same `main.ts` started
as production on the empty database and made the three tables (seen by hand); the schema command
was not run here.

## Once a night on two pods

| Setup                                                                            | Reports of one night on two pods                                                                                     | Test      |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | --------- |
| NestJS as documented (`@nestjs/schedule`)                                        | 2, one per pod, both at the due instant                                                                              | nvl-t582  |
| NestJS with a lock in PostgreSQL written by hand                                 | 1; the other pod's insert into the claims table finds the row                                                        | nvl-t583  |
| NestJS on pg-boss through `@wavezync/nestjs-pgboss` (community)                  | 1, started inside the minute it was due, not at its first second                                                     | nvl-t584  |
| Leyyo as documented for more than one pod (`SchedulerRecords` and `LockRecords`) | 1, at the due instant                                                                                                | nvl-t582  |
| Leyyo with the shared store forgotten (`CronerProvider` alone), under `test`     | 2, one per pod; each pod warns once at start, `leyyo.scheduler.memory`                                               | nvl-t585  |
| The same as production                                                           | none: the start fails, `leyyo.scheduler.memory-refused`                                                              | nvl-t585  |
| The same as production with `SCHEDULER_MEMORY_REASON`                            | 2, one per pod; each pod warns once with the reason, `leyyo.scheduler.memory.exception`                              | nvl-t585  |
| Leyyo with the shared store and the lock store forgotten                         | none: the start fails, `leyyo.scheduler.overlap-without-lock-store`                                                  | nvl-t597  |
| NestJS on `@nestjs/locks` (official) with a store in PostgreSQL the team writes  | 1, at the due instant, with its fencing token; the owner logs its lease once, the other pod skips with a debug line  | nvl-t1113 |
| The same with the store forgotten, under `test`                                  | 2, one per pod; a `LOG` line names the store in memory, no warning                                                   | nvl-t1068 |
| The same as production                                                           | none: the start fails, `LocksStorage: no LockStore is registered, and NODE_ENV is "production"` and the two ways out | nvl-t1068 |
| The same as production with `allowInMemoryStorage: true`                         | 2, one per pod, no line; the option takes no reason                                                                  | nvl-t1068 |

- **The time zone works on both** (nvl-t582): a pattern of `S M H * * *` with
  `timeZone: 'Europe/Istanbul'` / `timezone: 'Europe/Istanbul'` was due at the instant that clock
  showed, in processes started with `TZ=UTC`.
- **The lock by hand** is one table (`job`, `night`, `pid`, the first two its primary key), an
  `INSERT ... ON CONFLICT DO NOTHING RETURNING` and an `if` around the work. The table comes from a
  migration; a first version that made it with `CREATE TABLE IF NOT EXISTS` in `onModuleInit`
  crashed one of two pods starting together (`duplicate key value violates unique constraint
"pg_type_typname_nsp_index"`), seen while writing the topic, not a test.
- **pg-boss** replaces `@nestjs/schedule`: the schedule and its jobs live in its own schema, the
  pattern has five fields (no seconds) and its monitor sends the job some seconds into the minute.
  It installs on NestJS 12 and needs no Redis. `@nestjs/bullmq` 12.0.2 with a repeatable job is the
  other usual answer; it needs a Redis and was not measured.
- **Forgetting the lock on NestJS** is the documented default itself: two reports, nothing logged
  (nvl-t582, nvl-t593).
- **Forgetting the shared store on Leyyo** no longer passes without a word (nvl-t585; it did until
  `@leyyo/scheduler` 2.0.58, where the only trace was `"store":"memory"` in the info line
  `scheduler opened`). Three cases, all on `memory.main.ts`:
  - Under `test` (and `development`, by the package's code) both pods still run the night, two reports, and each pod
    writes one developer warning at start: `The scheduler store main keeps its runs in memory`,
    with the fix `Attach a store: SchedulerRecords.create('main').configure({ store: 'main'
}).attach() of @leyyo/scheduler-records.`
  - As production (`DEPLOY_ENV=production`; also `staging` and a process that states no
    environment, seen by hand) no pod starts: `leyyo.scheduler.memory-refused`, `The scheduler
store main would keep its runs in memory in production`. Since `@leyyo/scheduler` 2.0.66 its
    fix leads with the one line for a single pod, then the shared store for several pods:
    `For an application that runs one pod, state why memory is fine; one line is enough:`
    `SCHEDULER_MEMORY_REASON='one pod'` `(or schedulers.attachMemory('main', { memory: { reason:
'one pod' } })). With several pods, attach a shared store: SchedulerRecords.create('main')
.configure({ store: 'main' }).attach() of @leyyo/scheduler-records.` (three lines). No report
    is written twice, since none is written.
  - As production with `SCHEDULER_MEMORY_REASON='a single pod'` both pods start and both run the
    night: two reports again, and each pod warns once with the stated reason
    (`leyyo.scheduler.memory.exception`): `The scheduler store main keeps its runs in memory in
production: run one pod only, as every pod runs every job`, with the hint `The reason is taken
as given and cannot be checked: two pods with it run the nightly job twice, each with this one
warning.` The reason is a statement, not a check: nothing counts the pods, and since
    `@leyyo/scheduler` 2.0.63 the warning says so itself.
- **Forgetting the lock store on Leyyo** stops the start (nvl-t597): `NightlyReportScheduler cannot
overlap, and no lock store is attached`, with a fix, asserted in full, that gives both stores as
  the line to add (`Attach one in the setup, before the scheduler starts: LockRecords.create()
.configure({ store: 'main' }).attach() of @leyyo/lock-records`, `or LockCache.create().configure({
cache: 'main' }).attach() of @leyyo/lock-cache`) and the way out for a job that may overlap,
  `@Scheduler({ canOverlap: true })`; no night runs. The same error is
  what an application written for
  `@leyyo/scheduler-records` 2.0.0 gets after an update inside its `^2.0.0` range: with the
  packages raised and `main.ts` as it was, the 8 scenarios of this suite that start `main.ts` or
  `recover.main.ts` failed at start (seen while moving the topic, 2026-12-04; finding 2).

## A pod that dies in the run

The pod that runs the night is killed with SIGKILL, as an OOM kill would, while the report works.

| Setup                                                | The night of the dead pod                                                                                                                                                                                           | Test      |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| NestJS as documented                                 | the other pod was running its own copy and ends it: the duplicate is the spare                                                                                                                                      | nvl-t589  |
| NestJS with the lock by hand                         | lost: the claim of the dead pod stays, nobody runs the night again, nothing is logged                                                                                                                               | nvl-t587  |
| Leyyo, defaults (at most once)                       | lost: nobody runs it again; the pod that lives closes its record as `abandoned` after three missed beats and logs a warning                                                                                         | nvl-t587  |
| Leyyo, `delivery: 'at-least-once'` on the job        | the other pod takes it over after three missed beats: a second run of the same night with the trigger `takeover`                                                                                                    | nvl-t588  |
| NestJS on `@nestjs/locks`, defaults (a 30 s lease)   | lost: nobody runs it again, nothing is logged; the lease of the dead pod holds the job until it runs out, so the times of the next 20 to 30 s are skipped too (nvl-t1115)                                           | nvl-t1114 |
| Leyyo, `delivery` set but the shared store forgotten | the start fails: `leyyo.scheduler.at-least-once-without-store` under `test`; as production `leyyo.scheduler.memory-refused`, and with `SCHEDULER_MEMORY_REASON` `leyyo.scheduler.at-least-once-without-store` again | nvl-t586  |

- After the takeover the store holds both runs: `taken-over` (`schedule`) and `success`
  (`takeover`) (nvl-t588). The test runs with `SCHEDULER_HEARTBEAT_MS=300`; the default beat is 10 s, and
  three of them must be missed first (the README of `@leyyo/scheduler`; not timed here).
- The warning of the pod that lives (nvl-t587) is one line, `run of a dead pod abandoned, its lease
ran out`, with the job, the run id, the dead pod and when its lease ended. On `@leyyo/scheduler`
  2.0.42 the record stayed `running` for good and nothing was logged; it changed in 2.0.55.
- The night after (nvl-t596): both sides run it. On Leyyo the dead run is recorded as `abandoned`
  beside the new `success`, and no record is left `running` (on 2.0.42 it stayed `running`).
- With the lock by hand on NestJS the claim of the dead pod stays as it is: nothing in the table
  says that the night never ended, and nothing is logged (nvl-t587).
- On NestJS a takeover is the team's to build: a heartbeat column on the claim and a sweep that
  takes over a stale one. pg-boss retries a job whose worker stopped answering once the job
  expires (15 minutes by default, by its documentation); not measured.

## A night missed while every pod was down

A report every three seconds stands for the nights; both pods are stopped, two times pass, both
start again (nvl-t590).

| Setup                                         | The missed times                                                                 |
| --------------------------------------------- | -------------------------------------------------------------------------------- |
| NestJS as documented                          | skipped; no run, no line                                                         |
| Leyyo, defaults                               | skipped; no run, no line                                                         |
| Leyyo, `misfirePolicy: 'run-once'` on the job | the latest one runs at start, on one of the two pods, with the trigger `misfire` |
| NestJS on `@nestjs/locks`                     | skipped; no run, no line (nvl-t1116)                                             |

NestJS has no such option: `@Cron` keeps nothing between two starts. It takes a table of the last
night that ran and a check in `onApplicationBootstrap`, behind the same lock.

## A run longer than its interval

A report every two seconds that works for five (nvl-t591).

| Setup                                       | What happens                                                                                                                                                       |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| NestJS as documented, one pod               | the next run starts on top of the last one                                                                                                                         |
| NestJS, `waitForCompletion: true`, two pods | no run on a run inside a pod; the two pods still run at the same time                                                                                              |
| Leyyo as documented, two pods               | one run at a time across the pods; the times in between are recorded `skipped`, `overlap`                                                                          |
| NestJS on `@nestjs/locks`, two pods         | one run at a time across the pods (`@WithoutOverlapping()`); the times in between are a `DEBUG` line `Skipped …: a run is still in progress`, not kept (nvl-t1071) |

On Leyyo it is the lock `scheduler:running:<job>` in the lock store that keeps the runs apart
since `@leyyo/scheduler-records` 2.0.6 (the claim of the store before); the result is the same.

## What is kept and what is logged

| Night                  | NestJS as documented                                                                                                                                                                          | Leyyo                                                                                                                                                             | Test                 |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| went well              | no line, nothing kept                                                                                                                                                                         | an info line `run finished` with the job, the run id, `"status":"success"` and the duration; a record in `…scheduler_runs` (pod, trigger, planned time, duration) | nvl-t593             |
| failed                 | `ERROR [Scheduler] ServiceUnavailableException: the mail server refused the report`; stays up                                                                                                 | an error line `handler failed` with `velo.shop.ReportFailedError` and the stack; a record `failed` with the error's name and message; stays up                    | nvl-t592             |
| lost the claim (a pod) | nothing (the lock by hand logs what the team writes)                                                                                                                                          | nothing on the pod that did not get the night                                                                                                                     | nvl-t582             |
| on `@nestjs/locks`     | went well: no line, nothing kept; failed: the same line of `@nestjs/schedule`, stays up; the pod without the lease: a `DEBUG` line per time; the owner: one `LOG` line of its lease and token | the same as above                                                                                                                                                 | nvl-t1113, nvl-t1117 |

pg-boss keeps the job of each night in its `job` table (`completed`), a history without more code
(nvl-t584).

## The time zone and the clock change

| Case                                                        | NestJS                                                            | Leyyo                                                                                                                     | Test     |
| ----------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------- |
| `Europe/Istanbull`                                          | the start fails: `CronError: Invalid timezone.`; no job, no value | the start fails: `leyyo.scheduler.invalid-timezone`, `Job TypoReportScheduler has an unknown time zone: Europe/Istanbull` | nvl-t594 |
| `0 2 * * *` in Europe/Berlin, 28 March 2027 (no 02:00)      | once, at 03:00 CEST (`2027-03-28T01:00:00Z`)                      | the same                                                                                                                  | nvl-t595 |
| `0 2 * * *` in Europe/Berlin, 31 October 2027 (02:00 twice) | once, at the first 02:00 (`2027-10-31T00:00:00Z`)                 | the same                                                                                                                  | nvl-t595 |

Europe/Istanbul has had no clock change since 2016, so the clock change is measured in
Europe/Berlin, by asking the library each side times with (`CronTime` of cron under `@Cron`,
`nextDue` of the croner provider) for the nights around both changes: a script on each side, no
waiting.

## Code counted

Lines without blanks and comments. Not counted on either side: the work of the report
(`report.service.ts` 25 and `sample.ts` 8; `report.writer.ts` 26, `sample.config.ts` 13,
`report-failed.error.ts` 4) and what makes the process listen for the suite.

| Step                                                         | NestJS                                                                                                                                                                         | Leyyo                                                                                                                                                                                                                 |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The job every night, as documented                           | 48 lines in 4 files (`nightly-report.job.ts` 12, `main.ts` 12, `database.module.ts` 17, `database.ts` 7); runs on every pod                                                    | 32 lines in 2 files (`nightly-report.scheduler.ts` 17, `main.ts` 15, 2 of them the lock store); one run across the pods (nvl-t582). Until `@leyyo/scheduler` 2.0.58: 34 lines, `main.ts` 17, 3 of them the lock store |
| Once across the pods                                         | +23 lines: `night-claim.service.ts` 15, the job 12 → 19, the module +1; and a migration for the claims table                                                                   | nothing more                                                                                                                                                                                                          |
| The same with pg-boss                                        | 55 lines in 4 files (`boss-report.job.ts` 12, `boss.main.ts` 19, the two database files), two packages, instead of `@nestjs/schedule`                                          | not needed                                                                                                                                                                                                            |
| A dead pod's run taken over                                  | not in the framework                                                                                                                                                           | 1 line: `delivery: 'at-least-once'`                                                                                                                                                                                   |
| A missed night run at start                                  | not in the framework                                                                                                                                                           | 1 line: `misfirePolicy: 'run-once'`                                                                                                                                                                                   |
| No run on a run                                              | 1 option, `waitForCompletion: true`, inside a pod only                                                                                                                         | the default, across the pods                                                                                                                                                                                          |
| Once across the pods and no run on a run, on `@nestjs/locks` | +50 lines and a migration: `postgres-lock.store.ts` 45 (the package has no store but the one in memory), the job 12 → 15 (two decorators), `main.ts` 12 → 14; one package more | nothing more                                                                                                                                                                                                          |

Packages: NestJS `@nestjs/schedule` (and `@nestjs/typeorm`, `typeorm`, `pg` for the database it
has anyway); Leyyo `@leyyo/scheduler`, `@leyyo/scheduler-croner`, `@leyyo/scheduler-records`, for
the lock `@leyyo/lock-records` and its peer `@leyyo/lock`, which the application no longer
imports (new with `@leyyo/scheduler-records` 2.0.6) and,
for the store, `@leyyo/record` and `@leyyo/record-postgres` on `@leyyo/sql` and
`@leyyo/sql-postgres` (`@leyyo/entity-records` and `@leyyo/entity-postgres` until 2026-12-07).

## Where NestJS is ahead or equal

- **The time zone and the clock change are equal**: both are due at the instant of the zone's
  clock (nvl-t582) and both run once on the night without a 02:00 and once on the night with two
  (nvl-t595).
- **A mistyped time zone stops the start on both** (nvl-t594); Leyyo's message names the job and
  the value, Nest's neither.
- **A failed night is logged on both and neither process stops** (nvl-t592).
- **A pod that dies in the run**: NestJS as documented still delivers the report, since the other
  pod was running its copy (nvl-t589); Leyyo's default loses the night (nvl-t587) until the job
  says `delivery: 'at-least-once'` (nvl-t588). For a job that may run twice, the documented NestJS
  setup is the more robust default. What `@leyyo/scheduler` 2.0.55 changed is the trace, not the
  night: the lost run is closed as `abandoned` with a warning.
- **Fewer moving parts for one pod**: `@nestjs/schedule` needs no table and one package; Leyyo's
  shared store needs a record store, a lock store and six more packages (two of them for the
  lock, since `@leyyo/scheduler-records` 2.0.6).
- **One pod and no database starts as it is on NestJS**: `@nestjs/schedule` runs in production
  with nothing to state. Leyyo's memory store is refused there until the team states a reason
  (`SCHEDULER_MEMORY_REASON`, or `schedulers.attachMemory('main', { memory: { reason } })`), one
  more key for the service that really has one pod; since `@leyyo/scheduler` 2.0.66 the refusal's
  fix gives that line first (nvl-t585).
- **Updates inside the declared ranges**: the NestJS entries of this topic were not touched since
  the first measurement (2026-12-03). The Leyyo entries were rewritten three times: for the lock
  store that stopped the start, for the record stores that moved to their own packages, and for
  the store convention that stopped the build (finding 2).
- **The lock by hand is small**: 23 lines and one table give one report a night (nvl-t583).
- **pg-boss as the community row** gives one report a night and a history of the jobs with two
  packages and no table of the team's own (nvl-t584).
- **`waitForCompletion`** is one option against a run on a run inside a pod (nvl-t591).

## On `@nestjs/locks`, the official package

`@nestjs/locks` 1.0.1 (first stable version) gives a scheduled job a lease (`@OnOneInstance()`),
a run lock (`@WithoutOverlapping()`), fencing tokens and a loss signal (`LocksContext`), over a
`LockStore` the application implements; it ships only a store in memory. The row writes the
store in PostgreSQL as the package's documentation of `LockStore` describes it (one atomic
`INSERT … ON CONFLICT DO UPDATE … WHERE expired`, a compare-and-set for `renew()` and `release()`,
the database's clock) and passes the package's own contract cases, the concurrent ones included
(nvl-t1067). The report writes the token beside its row and refuses a lower one, as the package
asks of the resources a lock guards.

- **Equal now**: one report a night on two pods (nvl-t1113, Leyyo nvl-t582); no run on a run across
  the pods (nvl-t1071, Leyyo nvl-t591, where the hand-written NestJS row and `waitForCompletion`
  were behind); a missed time skipped by default (nvl-t1116); a failed night logged, the pod up
  (nvl-t1117).
- **Also equal**: fencing tokens. The package hands every run a token that grows across pods and a
  signal that aborts when the lock is lost (`LocksContext`); `@leyyo/scheduler` hands the run the
  fence of its lock as `ctx.fence` and an abort signal too (its README, scheduler-t363). Only the
  row on the package writes its token here (nvl-t1113, nvl-t1115); the Leyyo entry of this topic
  does not use `ctx.fence`. A forgotten store in production is refused on both sides (nvl-t1068,
  nvl-t585), each with the way out in its message.
- **NestJS ahead**: nothing measured here that Leyyo lacks. The package's leader election
  (`@LeaderElection()`) was not measured.
- **Leyyo ahead**: the store. Leyyo's lock and scheduler stores are packages
  (`LockRecords`, `SchedulerRecords`); on NestJS the team writes 45 lines of SQL and its migration,
  and gets them wrong easily: the first version of this row read `.length` of TypeORM's answer to an
  `UPDATE`, which on PostgreSQL is `[rows, count]`, so it renewed and released every lock, and only
  the contract cases found it (nvl-t1067). A dead pod's run: lost on both by default, but Leyyo
  closes it as `abandoned` with a warning and takes it over with one option (nvl-t587, nvl-t588);
  on the package nothing is logged and the lease of the dead pod keeps the job for the rest of its
  30 s, so the times in that window are skipped (nvl-t1114, nvl-t1115). A missed night: Leyyo
  runs it with `misfirePolicy: 'run-once'`, the package has no such option (nvl-t1116). What is
  kept: Leyyo records every run with its status; the package keeps nothing and logs a skip at
  `DEBUG` only (nvl-t1071, nvl-t1117). A forgotten store under `test` is a warning on Leyyo, a
  `LOG` line on the package (nvl-t1068); `allowInMemoryStorage: true` takes no reason, where
  `SCHEDULER_MEMORY_REASON` asks for one and repeats it in the warning (nvl-t585).
- **To measure alone**: none of these rows is a timing; the lease gap of nvl-t1115 (20 to 30 s,
  asserted between 16 and 34 s) follows from the default `ttl` and the renewal every `ttl / 3`.

## Where Leyyo is ahead since 2026-12-11

- **A forgotten shared store** (nvl-t585). NestJS as documented runs the night on every pod and
  logs nothing, in every environment (nvl-t582, nvl-t593). Leyyo without the store warns each pod
  under `test` and `development`, and does not start anywhere else until the store is attached or
  a reason is stated. Until `@leyyo/scheduler` 2.0.58 this row was equal: two reports and no
  warning on both sides (finding 1 of the first measurement).

## Left as it is, on purpose

Decided 2026-12-26 (nvl-1042, by the session that works the nvl items):

- **A night whose pod dies is lost on the defaults; the takeover is opt-in.** A takeover runs the
  job a second time from the start, and the scheduler cannot know what the first run had already
  done: a report mailed twice, payouts sent twice. Only the job knows it can run twice, so it says
  so with `delivery: 'at-least-once'` (nvl-t588). Without it the night is lost on both sides; NestJS
  logs nothing, while Leyyo closes the record as `abandoned` and warns, so the loss is seen
  (nvl-t587).
- **No run on a run is not behind**: NestJS's `waitForCompletion: true` keeps it inside one pod,
  and two pods still run at once; Leyyo's default holds across the pods (nvl-t591).

## Findings against Leyyo

1. **A stated reason is all the memory store asks for** (nvl-t585). With
   `SCHEDULER_MEMORY_REASON` set, two pods as production run the night twice, each with one
   warning at start. Since `@leyyo/scheduler` 2.0.63 the warning states it loudly (`run one pod
only, as every pod runs every job`; the hint: the reason is taken as given and cannot be
   checked), and the package's README says the same. It is still not checkable: nothing counts
   the pods, and the key, once in a ConfigMap, stays there when the service gets its second pod.
   A reason does not excuse a job that asks for a takeover: with it, `memory-recover.main.ts`
   stops as production with `leyyo.scheduler.at-least-once-without-store` (nvl-t586), the order
   the README of 2.0.63 states.
2. **Patch releases that stop the build or the start** (nvl-t597). Inside `^2.0.0` of
   `@leyyo/scheduler` and `@leyyo/scheduler-records`, and `^0.1.0` of `@leyyo/lock-records`, the
   batch of 2026-12-11 removed `recordsSchedulerStore`, `recordsLockStore`, `locks.use` and the
   `store` option of `.scheduler()` with no deprecation: the five entries with a store stopped
   compiling (`tsc`: four errors each) until they were rewritten for `SchedulerRecords` and
   `LockRecords`. Loud, at build time, and the new lines are shorter; the version numbers do not
   say it. The first time was a week before: `@leyyo/scheduler-records` 2.0.9 needs a
   lock store that 2.0.0 did not (from 2.0.6 on, by the READMEs of the releases; 2.0.0 and 2.0.9
   were run), and both are inside `^2.0.0`: an application that ran on 2.0.0
   fails its start with `leyyo.scheduler.overlap-without-lock-store` after an update, until it
   adds two packages and three lines. The error is loud and its fix is exact, so nothing runs
   twice; the version number does not say that a step was added. The README of
   `@leyyo/scheduler-records` marks the package experimental, with no stability promise, while
   `@leyyo/scheduler`, whose README names it as the store for more than one pod, is marked stable.
   Fixed since the first measurement:

- **A pod stopped as its run ends kept the job's lock** (seen while moving the topic, on
  `@leyyo/scheduler` 2.0.55): a pod that got SIGTERM in the milliseconds a run ended closed its
  entity store before the scheduler had freed the lock of the run, logged `the lock of a run
could not be freed; its lease runs out by itself` and left `scheduler:running:<job>` held for its
  lease, 30 s, so every pod recorded the job's times as `skipped`, `overlap`. Of 14 pods stopped 0
  to 30 ms after their run wrote its row, 3 left the lock held. Since 2026-12-11 the lock is freed
  next to the last write of the run and the drain waits for it (scheduler-327); measured again on
  2.0.75 with this topic's Leyyo application on `ly-postgres`, 66 pods stopped 0 to 5 ms after the
  run's `ended_at`: no lock held, no such line, every record checked `success`. A test of the
  package holds it (scheduler-t408). Several pods on the same tables were not run.
- **A fix that named a replaced package** (nvl-t586): `leyyo.scheduler.at-least-once-without-store`
  said `Plug in a shared store (SqlSchedulerStore of @leyyo/scheduler-sql)` on `@leyyo/scheduler`
  2.0.42; on 2.0.55 it said `recordsSchedulerStore of @leyyo/scheduler-records`, the package of
  the README, and on 2.0.62 it gives the line of the new convention, `SchedulerRecords.create()
.configure({ store: 'main' }).attach() of @leyyo/scheduler-records`.
- **A dead run stayed `running`** (nvl-t587, nvl-t596): on 2.0.42 the record of a run whose pod
  died stayed `running`, also after the next night ran, and nothing was logged. On 2.0.55 the
  next pod that reads it closes it as `abandoned` and logs a warning.
- **A forgotten shared store was silent** (nvl-t585): until `@leyyo/scheduler` 2.0.58
  `CronerProvider.create().attach()` alone ran the night on every pod, and the only trace was
  `"store":"memory"` in an info line. On 2.0.62 it is a developer warning under `test` and
  `development` and a refused start elsewhere.
- **Two fixes that misled** (nvl-t597, and by hand): on `@leyyo/scheduler` 2.0.62 the fix of
  `leyyo.scheduler.overlap-without-lock-store` began with `import { locks } from '@leyyo/lock';
then LockRecords.create()...`, an import the line does not use; on 2.0.63 it begins `Attach one
in the setup, before the scheduler starts: LockRecords.create()...`. On `@leyyo/record` 0.1.4
  the fix of `leyyo.record.missing-collection` for the lock store's table offered
  `shouldCreateCollections: true`, an option `LockRecords` does not have; on 0.1.5 it names the
  schema command or `SCHEMA_ON_START=true`, and the option only as one that some stores have.

## Not measured

- **The lock store on Redis**, `LockCache` of `@leyyo/lock-cache`: the other store the
  scheduler's README names; this topic may use PostgreSQL only.
- **The default beat**: the dead run was closed as `abandoned` with `SCHEDULER_HEARTBEAT_MS=300`;
  with the default of 10 s it takes three beats and the next look of a pod (the README of
  `@leyyo/scheduler`; not timed here).
- **`@nestjs/bullmq`** with a repeatable job: it needs a Redis, and this topic may use PostgreSQL
  only.
- **pg-boss with a dead pod, a missed night or a long run**: its documentation describes a retry
  after the job expires; the defaults are minutes long.
- **A real 02:00 and a real clock change**: the pattern is moved to a time a few seconds ahead, and
  the clock change is asked of the timing libraries, not waited for.
- **The whole suite as production**: the pods run under `NODE_ENV=test`; only the forgotten
  shared store (nvl-t585, nvl-t586) is also started as production.
- **More than two pods, and pods on different machines**: both pods run on one machine with one
  clock; the lock by hand rounds the clock to the second, which two machines may not share.
- **The lock by hand with `pg_try_advisory_lock`**, the other common recipe.
