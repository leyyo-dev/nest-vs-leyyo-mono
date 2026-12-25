# A cron job on two replicas

A cron job on two replicas (A25): the same scenario on both sides, run by the suite in `suite/`. `leyyo/` and `nest/` are the two applications. The pitfalls named here (A25) are the ones of the root README, "What each answers".

Tested (2026-12-26, macOS, Apple M3 Max): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/common` 12.7.6, `@nestjs/core` 12.7.6, `@nestjs/platform-express` 12.7.6, `@nestjs/schedule` 12.0.5, `class-transformer` 0.5.1, `class-validator` 0.15.1, `pg` 8.23.1; `@leyyo/common-http` 2.0.90, `@leyyo/core` 2.0.298, `@leyyo/lock` 2.0.8, `@leyyo/lock-records` 0.1.14, `@leyyo/record` 0.1.27, `@leyyo/record-postgres` 0.1.14, `@leyyo/record-sql` 0.1.16, `@leyyo/scheduler` 2.0.75, `@leyyo/scheduler-croner` 2.0.24, `@leyyo/scheduler-records` 2.0.22, `@leyyo/server` 2.0.155, `@leyyo/server-node` 2.0.45, `@leyyo/sql` 2.0.59, `@leyyo/sql-postgres` 2.0.40.

## Run it

```sh
npm test -w @leyyo/nest-vs-leyyo-cron
```

It needs the PostgreSQL of the container catalog (`SQL_POSTGRES_HOST`, `SQL_POSTGRES_PORT`, `SQL_POSTGRES_DATABASE`, `SQL_POSTGRES_USER`, `SQL_POSTGRES_PASSWORD`); without `SQL_POSTGRES_HOST` the suite is skipped.

## What each answers

| Pitfall                                                             | NestJS answers                                 | Leyyo answers                                                                                                                                                                      |
| ------------------------------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A25 a job every 2 s on two replicas, rows into one PostgreSQL table | every replica runs every tick: 2 rows per tick | one replica claims each tick in the scheduler's store on PostgreSQL: 1 row per tick (since `@leyyo/scheduler-records` 2.0.6 with a lock store attached, 2 more lines in `main.ts`) |

## On the Scoreboard

| Id                | Criterion                             | Ahead | Margin | Figure                                                       | Tests       |
| ----------------- | ------------------------------------- | ----- | ------ | ------------------------------------------------------------ | ----------- |
| cron-two-replicas | a job every 2 s on two replicas (A25) | leyyo | large  | 1 row per tick (lock store, 2 more lines) vs 2 rows per tick | samples-t18 |

## Tests

| Id          | What it asserts                                                            | File                |
| ----------- | -------------------------------------------------------------------------- | ------------------- |
| samples-t18 | A25 a job every 2 s on two replicas: Nest runs each tick twice, Leyyo once | `test/cron.test.ts` |
