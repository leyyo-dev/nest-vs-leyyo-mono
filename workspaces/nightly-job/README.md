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
the claims of Nest's lock, the records of Leyyo's scheduler through `LEYYO_TABLE_PREFIX`, the
schema of pg-boss) and dropped at the end. No credential is in the repository.

Tested (2026-12-03, macOS): Node.js 26.12.1, TypeScript 6.0.3, PostgreSQL 16.15, pg 8.23.1;
`@nestjs/core` and `@nestjs/common` 12.6.3 on Express, `@nestjs/schedule` 12.0.4 (cron 4.4.0),
`@nestjs/typeorm` 12.0.3 with TypeORM 1.1.4, pg-boss 12.40.1 through `@wavezync/nestjs-pgboss`
7.0.2; `@leyyo/core` 2.0.160, `@leyyo/server` 2.0.69 on `@leyyo/server-node` 2.0.22,
`@leyyo/scheduler` 2.0.42, `@leyyo/scheduler-croner` 2.0.17 (croner 11.0.1),
`@leyyo/scheduler-records` 2.0.0, `@leyyo/entity-records` 2.0.1, `@leyyo/entity-postgres` 2.0.24,
`@leyyo/sql` 2.0.33 with `@leyyo/sql-postgres` 2.0.30.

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

## Once a night on two pods

| Setup                                                               | Reports of one night on two pods                                 | Test     |
| ------------------------------------------------------------------- | ---------------------------------------------------------------- | -------- |
| NestJS as documented (`@nestjs/schedule`)                           | 2, one per pod, both at the due instant                          | nvl-t582 |
| NestJS with a lock in PostgreSQL written by hand                    | 1; the other pod's insert into the claims table finds the row    | nvl-t583 |
| NestJS on pg-boss through `@wavezync/nestjs-pgboss` (community)     | 1, started inside the minute it was due, not at its first second | nvl-t584 |
| Leyyo as documented for more than one pod (`recordsSchedulerStore`) | 1, at the due instant                                            | nvl-t582 |
| Leyyo with the shared store forgotten (`CronerProvider` alone)      | 2, one per pod, and no warning                                   | nvl-t585 |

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
- **Forgetting the shared store on Leyyo** gives the same two reports. The only trace is a field of
  an info line at start, `"message":"scheduler opened","fields":{"store":"memory"`; no warning says
  that the runs are kept per pod (nvl-t585).

## A pod that dies in the run

The pod that runs the night is killed with SIGKILL, as an OOM kill would, while the report works.

| Setup                                                | The night of the dead pod                                                                                        | Test     |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | -------- |
| NestJS as documented                                 | the other pod was running its own copy and ends it: the duplicate is the spare                                   | nvl-t589 |
| NestJS with the lock by hand                         | lost: the claim of the dead pod stays, nobody runs the night again, nothing is logged                            | nvl-t587 |
| Leyyo, defaults (at most once)                       | lost: nobody runs it again; its record stays `running` in the store                                              | nvl-t587 |
| Leyyo, `delivery: 'at-least-once'` on the job        | the other pod takes it over after three missed beats: a second run of the same night with the trigger `takeover` | nvl-t588 |
| Leyyo, `delivery` set but the shared store forgotten | the start fails: `leyyo.scheduler.at-least-once-without-store`                                                   | nvl-t586 |

- After the takeover the store holds both runs: `taken-over` (`schedule`) and `success`
  (`takeover`) (nvl-t588). The test runs with `SCHEDULER_HEARTBEAT_MS=300`; the default beat is 10 s, and
  three of them must be missed first (the README of `@leyyo/scheduler`; not timed here).
- The night after (nvl-t596): both sides run it. On Leyyo the dead run is still recorded as
  `running` beside the new `success`; `scheduler.clear(runId)` is there to close such a run (its
  README; not run here).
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

NestJS has no such option: `@Cron` keeps nothing between two starts. It takes a table of the last
night that ran and a check in `onApplicationBootstrap`, behind the same lock.

## A run longer than its interval

A report every two seconds that works for five (nvl-t591).

| Setup                                       | What happens                                                                              |
| ------------------------------------------- | ----------------------------------------------------------------------------------------- |
| NestJS as documented, one pod               | the next run starts on top of the last one                                                |
| NestJS, `waitForCompletion: true`, two pods | no run on a run inside a pod; the two pods still run at the same time                     |
| Leyyo as documented, two pods               | one run at a time across the pods; the times in between are recorded `skipped`, `overlap` |

## What is kept and what is logged

| Night                  | NestJS as documented                                                                          | Leyyo                                                                                                                                                             | Test     |
| ---------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| went well              | no line, nothing kept                                                                         | an info line `run finished` with the job, the run id, `"status":"success"` and the duration; a record in `…scheduler_runs` (pod, trigger, planned time, duration) | nvl-t593 |
| failed                 | `ERROR [Scheduler] ServiceUnavailableException: the mail server refused the report`; stays up | an error line `handler failed` with `velo.shop.ReportFailedError` and the stack; a record `failed` with the error's name and message; stays up                    | nvl-t592 |
| lost the claim (a pod) | nothing (the lock by hand logs what the team writes)                                          | nothing on the pod that did not get the night                                                                                                                     | nvl-t582 |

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

| Step                               | NestJS                                                                                                                                | Leyyo                                                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| The job every night, as documented | 48 lines in 4 files (`nightly-report.job.ts` 12, `main.ts` 12, `database.module.ts` 17, `database.ts` 7); runs on every pod           | 31 lines in 2 files (`nightly-report.scheduler.ts` 17, `main.ts` 14); one run across the pods (nvl-t582) |
| Once across the pods               | +23 lines: `night-claim.service.ts` 15, the job 12 → 19, the module +1; and a migration for the claims table                          | nothing more                                                                                             |
| The same with pg-boss              | 55 lines in 4 files (`boss-report.job.ts` 12, `boss.main.ts` 19, the two database files), two packages, instead of `@nestjs/schedule` | not needed                                                                                               |
| A dead pod's run taken over        | not in the framework                                                                                                                  | 1 line: `delivery: 'at-least-once'`                                                                      |
| A missed night run at start        | not in the framework                                                                                                                  | 1 line: `misfirePolicy: 'run-once'`                                                                      |
| No run on a run                    | 1 option, `waitForCompletion: true`, inside a pod only                                                                                | the default, across the pods                                                                             |

Packages: NestJS `@nestjs/schedule` (and `@nestjs/typeorm`, `typeorm`, `pg` for the database it
has anyway); Leyyo `@leyyo/scheduler`, `@leyyo/scheduler-croner`, `@leyyo/scheduler-records` and,
for the store, `@leyyo/entity`, `@leyyo/entity-records`, `@leyyo/entity-postgres` on `@leyyo/sql`
and `@leyyo/sql-postgres`.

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
  setup is the more robust default.
- **Fewer moving parts for one pod**: `@nestjs/schedule` needs no table and one package; Leyyo's
  shared store needs an entity store and four more packages.
- **The lock by hand is small**: 23 lines and one table give one report a night (nvl-t583).
- **pg-boss as the community row** gives one report a night and a history of the jobs with two
  packages and no table of the team's own (nvl-t584).
- **`waitForCompletion`** is one option against a run on a run inside a pod (nvl-t591).

## Findings against Leyyo

1. **A forgotten shared store is silent** (nvl-t585). `CronerProvider.create().attach()` without
   `.scheduler({ store })` runs the night on every pod, exactly as `@nestjs/schedule` does, and
   the only trace is `"store":"memory"` in the info line `scheduler opened`. The README says the
   memory store is for one pod; nothing at start says so.
2. **A fix that names a replaced package** (nvl-t586). `leyyo.scheduler.at-least-once-without-store`
   says `Plug in a shared store (SqlSchedulerStore of @leyyo/scheduler-sql)`, while the README of
   `@leyyo/scheduler-records` says it replaces `@leyyo/scheduler-sql`.
3. **A dead run stays `running`**. With the default delivery the record of a run whose pod died
   was still `running` seconds later (nvl-t587) and after the next night ran (nvl-t596); the
   history shows a run that is still going. Nothing is logged about it on the pod that lives.

## Not measured

- **Leyyo's published versions.** The repository has `@leyyo/scheduler` 2.0.42 and
  `@leyyo/scheduler-records` 2.0.0 installed; 2.0.54 and 2.0.8 are published. Their READMEs say a
  job that cannot overlap then holds a lock of `@leyyo/lock` and the start fails without a lock
  store (`leyyo.scheduler.overlap-without-lock-store`): `main.ts` grows by
  `locks.use(recordsLockStore({ store: 'main' }))` and two packages. Read, not run; installing
  them here would change `workspaces/cron` too.
- **`@nestjs/bullmq`** with a repeatable job: it needs a Redis, and this topic may use PostgreSQL
  only.
- **pg-boss with a dead pod, a missed night or a long run**: its documentation describes a retry
  after the job expires; the defaults are minutes long.
- **A real 02:00 and a real clock change**: the pattern is moved to a time a few seconds ahead, and
  the clock change is asked of the timing libraries, not waited for.
- **More than two pods, and pods on different machines**: both pods run on one machine with one
  clock; the lock by hand rounds the clock to the second, which two machines may not share.
- **The lock by hand with `pg_try_advisory_lock`**, the other common recipe.
