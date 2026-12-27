# A migration after a schema change

What a team types, writes and gets when a table with rows changes its shape, on NestJS 12 with
TypeORM and on Leyyo with `@leyyo/sql-migrate` (nvl-56), on a real PostgreSQL. Release 1 of the
bike shop has a table `bikes` (`id`, `name`, `price`, `color`) with two rows in production.
Release 2 adds a required column (`currency`, not null), renames one (`price` to `priceCents`;
`price_cents` on the Leyyo side, whose rules name columns in snake_case) and drops one (`color`).
Each application is built with its own compiler settings and run from `dist/` as a process of its
own; the suite asserts what the processes printed, how they ended and what the table holds.

```sh
SQL_POSTGRES_HOST=127.0.0.1 SQL_POSTGRES_PORT=35432 SQL_POSTGRES_DATABASE=... SQL_POSTGRES_USER=... \
  SQL_POSTGRES_PASSWORD=... npm test -w @leyyo/nest-vs-leyyo-migration
```

It needs the container `ly-postgres` of the leyyo catalog and the `SQL_POSTGRES_*` keys; without
`SQL_POSTGRES_HOST` every test is skipped. Every scenario gets a schema of its own,
`nvl_migration_{run}_{n}`, which both sides use as their search path (`NVL_MIGRATION_SCHEMA`); the
suite drops them at its end and touches nothing else of the database. No credential is in the
repository.

Tested (2026-12-04, macOS): Node.js 26.12.1, TypeScript 6.0.3, PostgreSQL 16 (`postgres:16-alpine`),
pg 8.23.1; `@nestjs/core` and `@nestjs/common` 12.6.3 on Express, `@nestjs/typeorm` 12.0.3 with
TypeORM 1.1.4 and its CLI; `@leyyo/core` 2.0.163, `@leyyo/server` 2.0.73 on `@leyyo/server-node`
2.0.22, `@leyyo/sql` 2.0.37 with `@leyyo/sql-postgres` 2.0.31, `@leyyo/sql-migrate` 2.0.18 on
`@leyyo/migrate` 2.0.23, the `leyyo` CLI of `@leyyo/cli-runner` 2.0.66.
Re-run (2026-12-07) with `@leyyo/lock` 2.0.1: `@leyyo/sql-migrate` 2.0.19 on `@leyyo/migrate` 2.0.24;
every test passed as before.
Re-run (2026-12-27): `@leyyo/core` 2.0.315, `@leyyo/sql-migrate` 2.0.37 on `@leyyo/migrate` 2.0.35, PostgreSQL
of the `ly-postgres` container; every test passed, with nvl-t1145 and nvl-t1146 new.

## The two ways

|                         | NestJS                                                                                                                          | Leyyo                                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Where the docs send you | the database chapter: migrations are TypeORM's business, run by its CLI outside the application (no dependency injection there) | the README of `@leyyo/sql-migrate`: SQL files in the application's assets, run by a task of the application or at its start |
| The model               | entities (`@Entity`, `@Column`); the CLI compares them with the database                                                        | none: `@leyyo/sql` runs statements, so nothing can be compared                                                              |
| A migration             | a TypeScript class with `up` and `down`, generated from the diff or written by hand                                             | a file `V002__name.sql` written by hand (or a step in code); forward only, no `down`                                        |
| History                 | table `migrations` (`timestamp`, `name`)                                                                                        | table `leyyo_migrations` (`kind`, `version`, `name`, `checksum`, `applied_at`, `duration_ms`)                               |
| Run as a job            | `typeorm -d dist/data-source.js migration:run`                                                                                  | `leyyo migrate` (the task `sql.migrate` of the application)                                                                 |
| Run at start            | `migrationsRun: true` in the options of `TypeOrmModule.forRoot`                                                                 | `SQL_MIGRATE_ON_START=true` (`leyyo start --migrate`)                                                                       |
| The shortcut            | `synchronize: true`, which the documentation shows in its first example and warns not to use in production                      | none                                                                                                                        |

What exists on the Leyyo side and what does not, plainly: there is the engine with its history,
checksums, lock and transactions, the task and the setting for the start. There is no generator of
the statements (since `@leyyo/cli` 2.0.167 `leyyo generate migration` names the next file of a
connection, `src/assets/migrations/{tech}/{connection}/V{n}__{name}.sql`, and its statements are
still written by hand; nvl-t666), no `down` and no task that goes back
(nvl-t671), no command that checks a schema against the code, and nothing like `synchronize`;
`leyyo migrate --dry-run` lists what is pending and applies nothing (nvl-t1145). The READMEs of leyyo/orm-mono (`@leyyo/orm-typeorm` and its siblings) say
nothing about migrations; a team on one of those ORMs uses the ORM's own tool.

## The journey of release 2

| Step                         | NestJS                                                                                                                                                                                                | Leyyo                                                                           | Tests              |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------ |
| Change the code              | the entity: two properties renamed or added, one removed                                                                                                                                              | the statement of the repository and the DTO                                     |                    |
| Get a migration              | `npm run build`, then `npx typeorm -d dist/data-source.js migration:generate src/migrations/PriceCentsCurrency`: a file of 16 lines                                                                   | write `V002__price_cents_currency.sql` by hand: 4 lines                         | nvl-t662, nvl-t666 |
| What the generator wrote     | `DROP COLUMN "price"`, `DROP COLUMN "color"`, `ADD "priceCents" integer NOT NULL`, `ADD "currency" text NOT NULL`: the rename is a drop and an add                                                    | no generator                                                                    | nvl-t662           |
| Run it as generated          | fails: `Migration "PriceCentsCurrency1764800000000" failed, error: column "priceCents" of relation "bikes" contains null values`, exit code 1, `ROLLBACK`; the table is unchanged                     |                                                                                 | nvl-t663           |
| Add defaults so that it runs | runs, exit code 0, `has been executed successfully`; every `priceCents` is `0`: the prices are gone, and nothing said so                                                                              |                                                                                 | nvl-t664           |
| Correct it by hand           | replace the four statements of `up` (rename, add with a default, drop the default, drop `color`) and the four of `down`: a file of 15 lines, its 8 generated statements replaced by 7 written by hand | (the file is written by hand from the start)                                    |                    |
| Run it                       | `npm run build`, `npx typeorm -d dist/data-source.js migration:run`: the prices are kept; every statement is printed                                                                                  | `npm run build`, `leyyo migrate`: the prices are kept; one `info` line per step | nvl-t665, nvl-t666 |
| Run it twice                 | `No migrations are pending`, exit code 0                                                                                                                                                              | no step applied, `task finished`, exit code 0                                   | nvl-t665, nvl-t666 |

In the monorepo of this repository `leyyo migrate` typed in the application's own folder stops
with `leyyo.cli.start.which-app` (`Several applications; pick one with -w: leyyo, nest, suite,
leyyo, ...`) and needs `-w @leyyo/nest-vs-leyyo-migration-leyyo` (nvl-t679); in a repository with
one application it needs no flag.

## Two at once, a failure halfway, going back

| Scenario                                                                  | NestJS                                                                                                                                                                                                                                                     | Leyyo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Tests    |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Two deploy jobs at once (both have read the history before either writes) | no lock: both start the migration; one ends with exit code 0, the other with `Migration "PriceCentsCurrency1764800000000" failed, error: column "price" does not exist` and exit code 1. The table is right, the history has the migration one time        | `pg_advisory_xact_lock`: one task applies the step, the other waits and finds it applied; both end with exit code 0, one `Step applied` line in all                                                                                                                                                                                                                                                                                                                                                                                                                                                        | nvl-t667 |
| Two pods that migrate at start                                            | the pod that lost logs the same failure and `ERROR [TypeOrmModule] Unable to connect to the database. Retrying (1)...`, connects again three seconds later, finds nothing pending and starts; both pods answer 200. The pod that won logs nothing about it | both pods start and answer 200; one logs `Step applied`, the other nothing; no warning, no error                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | nvl-t668 |
| A migration whose second statement fails                                  | `Migration "StockAndBroken1764900000000" failed, error: relation "bikes_missing" does not exist`, `ROLLBACK`, exit code 1; the column of the first statement is not there, the history has no row                                                          | `a statement of a step failed` (`statement: 2`, `line: 3`, the text; since `@leyyo/sql-migrate` 2.0.36), `Step failed` with `"version":3,"name":"stock_and_broken"` and the file as `origin` (since `@leyyo/migrate` 2.0.23), then `task failed`, exit code 1; the column of the first statement is not there, the history has no row. The error is `SQL database main could not run the statement (transaction)` with the cause `relation "bikes_missing" does not exist`. At start: the same `Step failed` line, `application start failed`, `bootstrap hook SqlMigrateHost.migrate failed`, exit code 1 | nvl-t669 |
| Two pending, the second fails                                             | one transaction around all of them (TypeORM's default, `--transaction all`): the first is taken back too, after the CLI printed that it `has been executed successfully`                                                                                   | a savepoint per step: the first stays applied and recorded, the second leaves nothing; with `SQL_MIGRATE_IS_ALL_OR_NOTHING=true` both are taken back and a `warn` line names the first (nvl-t1146)                                                                                                                                                                                                                                                                                                                                                                                                         | nvl-t670 |
| Going back                                                                | `migration:revert` runs the `down` of the last migration: `price` is back with its values, `color` is back as a column of `null`s (a dropped column's data cannot come back)                                                                               | no such task (`Unknown task: sql.rollback`, known: `core.schema`, `sql.migrate`, `sql.seed`): a mistake is fixed with a new step                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | nvl-t671 |
| A migration edited after it ran                                           | `No migrations are pending`, exit code 0: the change never reaches the database and nothing says so                                                                                                                                                        | stops before any step: `leyyo.migrate.changed-checksum`, `The migration 2 (price_cents_currency) of postgres/main changed after it was applied`, with the fix `Put the file back as it was and write the change as a new step with the next version.`                                                                                                                                                                                                                                                                                                                                                      | nvl-t672 |

## The application and a schema that is behind or ahead

| Scenario                                                       | NestJS                                                                                                                                                                                                          | Leyyo                                                                                                                                                                                                                     | Tests     |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| Release 2 on the schema of release 1, nothing migrated         | starts (`Nest application successfully started`); the first `GET /bikes` is a 500 `Internal server error`, the log has `QueryFailedError: column Bike.priceCents does not exist`                                | starts (`application started`); the first `GET /bikes` is a 500 `leyyo.core.InternalError`, the log has `SQL database main could not run the statement (execute)` with the cause `column "price_cents" does not exist`    | nvl-t673  |
| The same, migrating at start                                   | migrates, then listens; answers the bikes with their prices; the log has no line about the migration                                                                                                            | migrates, then listens (`Step applied` comes before `http server listening`); answers the bikes with their prices                                                                                                         | nvl-t674  |
| Release 1 on the schema of release 2 (a rollback of the image) | starts; the first request is a 500, `column Bike.price does not exist`. `migration:run` of release 1 says `No migrations are pending` and nothing about the migration it does not know                          | starts; the first request is a 500, `column "price" does not exist`. With the migrations at start it warns `An applied step no longer exists` (version 2, `price_cents_currency`); without them nothing reads the history | nvl-t675  |
| The entity changed and nobody wrote a migration                | `migration:generate --check` ends with exit code 1 and `Unexpected changes in database schema were found in check mode`, and with 0 once the schema matches; `migration:show` marks the pending migration `[ ]` | no model, so nothing to compare; a statement that names a missing column fails when it runs                                                                                                                               | nvl-t676  |
| Listing the pending steps                                      | `migration:show`: `[X] 1 CreateBikes1764000000000`, `[ ] PriceCentsCurrency1764800000000`, exit code 0                                                                                                          | `leyyo migrate --dry-run`: one `info` line `Step pending` with version 2, its name and its file; nothing applied, exit code 0                                                                                             | nvl-t1145 |

Neither side checks at start whether the schema fits the code: the first failure is the first
request that reads the changed table (nvl-t673).

## `synchronize: true`

The database chapter of the NestJS documentation sets `synchronize: true` in its first example
and warns that it should not be used in production. Leyyo has nothing like it.

| Scenario                                                            | What happened                                                                                                                                                                                                                                       | Tests    |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| The entity of release 2 on the table of release 1 with rows         | the application does not start: every three seconds `ERROR [TypeOrmModule] Unable to connect to the database. Retrying (n)...` followed by `QueryFailedError: column "priceCents" of relation "bikes" contains null values`. The table is unchanged | nvl-t677 |
| The same on an empty table                                          | starts; `price` and `color` are dropped, `priceCents` and `currency` added; the log has no line about it                                                                                                                                            | nvl-t677 |
| With a default for each new column (`default: 0`, `default: 'EUR'`) | starts and answers 200: every bike has `priceCents: 0`. The renamed column was dropped with its values and a new one added; the log has no line about it                                                                                            | nvl-t678 |

## What is logged

| When                                | NestJS                                                                                                                  | Leyyo                                                                                                                                                                                                  |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The CLI or the task applies a step  | every statement (`query: ALTER TABLE ...`), `Migration PriceCentsCurrency1764800000000 has been executed successfully.` | `{"level":"info","logger":"leyyo.migrate.MigrateEngine","message":"Step applied","fields":{..."version":2,"name":"price_cents_currency","durationMs":3}}`                                              |
| The application applies it at start | nothing (TypeORM's `logging` is off by default)                                                                         | the same `Step applied` line                                                                                                                                                                           |
| Nothing to do                       | `No migrations are pending`                                                                                             | `task started`, `task finished`                                                                                                                                                                        |
| A step fails                        | the statement, the PostgreSQL message, the name of the migration, the stack                                             | `Step failed` with the step's `version`, `name` and file (`origin`) and the PostgreSQL message as the cause of `SqlQueryError`; before it the statement, its number and line, literals masked (2.0.36) |

## Code counted

Lines without blanks and comments, for what the migration of release 2 needs.

| What                                                | NestJS                                                                                                                                           | Leyyo                                                                |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| Once per project                                    | `src/data-source.ts` 9 lines, the script `typeorm` 1 line                                                                                        | `import '@leyyo/sql-migrate';` 1 line, the package in `dependencies` |
| The first migration (release 1)                     | `1764000000000-CreateBikes.ts` 12 lines                                                                                                          | `V001__create_bikes.sql` 6 lines                                     |
| The migration of release 2                          | generated 16 lines, its 8 statements replaced by 7 written by hand: `1764800000000-PriceCentsCurrency.ts` 15 lines (4 statements `up`, 3 `down`) | `V002__price_cents_currency.sql` 4 lines, all by hand                |
| Commands from the changed code to the changed table | 4: build, `migration:generate`, build, `migration:run`                                                                                           | 2: build, `leyyo migrate`                                            |
| To migrate at start instead                         | `migrations` and `migrationsRun: true` in `forRoot`: 2 lines                                                                                     | `SQL_MIGRATE_ON_START=true`                                          |

## What is checked for you and what breaks silently if forgotten

| Forgotten or done wrong                        | NestJS                                                                                                                 | Leyyo                                                                  |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Reading the generated migration before it runs | with rows and required columns PostgreSQL refuses it (nvl-t663); with defaults the prices are lost silently (nvl-t664) | not applicable: nothing is generated                                   |
| Writing a migration for a changed entity       | `migration:generate --check` in CI finds it (nvl-t676); nothing at start                                               | nothing; the first statement on the column fails (nvl-t673)            |
| Running the migration before the new release   | nothing at start; the first request is a 500 (nvl-t673)                                                                | the same (nvl-t673)                                                    |
| Running it from one place only                 | a second runner fails or, in a pod, retries (nvl-t667, nvl-t668)                                                       | the lock lets one run (nvl-t667, nvl-t668)                             |
| Leaving an applied migration as it was         | an edit is ignored silently (nvl-t672)                                                                                 | an edit stops the run with `leyyo.migrate.changed-checksum` (nvl-t672) |
| Deploying an older image on a newer schema     | nothing (nvl-t675)                                                                                                     | a warning when the migrations run at start (nvl-t675)                  |

## Where NestJS is ahead or equal

- **A generator.** TypeORM writes a migration from the diff of the entities and the database
  (nvl-t662); Leyyo has none, every step is written by hand. The generated file has to be read:
  a rename comes as a drop and an add (nvl-t662, nvl-t664).
- **A drift check.** `migration:generate --check` fails a CI job while the entities and the
  schema differ (nvl-t676). Leyyo has nothing to compare: its steps are written by hand, with no
  schema taken from the entities.
- **Equal since `@leyyo/migrate` of 2026-12-16: the pending steps listed.** `migration:show`
  marks the applied and the pending migrations (nvl-t676); `leyyo migrate --dry-run` logs one
  `Step pending` line per pending step, with its version, name and file, and applies nothing.
  Both end with exit code 0 while a step is pending, so neither fails a CI job by itself
  (nvl-t1145).
- **Going back.** `migration:revert` runs the `down` a team wrote (nvl-t671). Leyyo is forward
  only by design, as Flyway's community edition is; going back is a new step.
- **Equal since `@leyyo/sql-migrate` 2.0.36: the failing statement is printed** (nvl-t669, 2026-12-26).
  TypeORM prints `query failed: ALTER TABLE "bikes_missing" ADD "stock" integer`; Leyyo logs
  `a statement of a step failed` before `Step failed`, with `statement: 2`, `statements: 2`,
  `line: 3` of the file and `text: ALTER TABLE bikes_missing ADD COLUMN stock integer`. Leyyo's
  text has its string literals and comments masked (`'***'`), since a migration may hold a
  password; TypeORM prints its statement as it is.
- **Equal: a failing migration is named** (nvl-t669). TypeORM prints `Migration
"StockAndBroken1764900000000" failed`; Leyyo logs `Step failed` with the version, the name and
  the file of the step since `@leyyo/migrate` 2.0.23. Up to 2.0.22 NestJS was ahead: Leyyo's
  output named neither the step nor its file.
- **Equal: a step that fails halfway** leaves nothing of itself on either side (nvl-t669).
- **Equal: a second run** does nothing and ends with exit code 0 on both (nvl-t665, nvl-t666).
- **Equal: the application on a schema that is behind** starts on both sides and fails at the
  first request, with the missing column in the log (nvl-t673).
- **Equal in the end: two NestJS pods with `migrationsRun`** both serve (nvl-t668), because
  `TypeOrmModule` tries again; the way there is a failed migration in one pod's log.
- **Different, not better or worse: two pending migrations, the second fails.** TypeORM takes
  both back, Leyyo keeps the first (nvl-t670). Each side has a setting for the other's way:
  TypeORM `--transaction each`, Leyyo `SQL_MIGRATE_IS_ALL_OR_NOTHING=true` since
  `@leyyo/sql-migrate` 2.0.37, which takes both back too and logs a `warn` line, `Migrations
taken back with the failed one`, with the versions it took back (nvl-t1146), where TypeORM's
  output says the first `has been executed successfully` and nothing about taking it back.

## Findings against Leyyo

1. **Fixed in `@leyyo/migrate` 2.0.23: a failing step is named** (nvl-t669). The task and the
   start log `Step failed` (`leyyo.migrate.MigrateEngine`, level `error`) with `"version":3`,
   `"name":"stock_and_broken"`, the file as `origin` and the full error; `task failed` follows
   with the error's name and message and `alreadyLogged`. Up to 2.0.22 the output had only `SQL
database main could not run the statement (transaction)` and the cause, and the step
   (`V003__stock_and_broken.sql`) was nowhere in it.
2. **No generator, no `down`** (nvl-t666, nvl-t671): what the README says ("forward only")
   holds; a team coming from TypeORM loses `migration:generate`, `--check` and
   `migration:revert`. `migration:show` has its counterpart in `leyyo migrate --dry-run` since
   2026-12-16 (nvl-t1145).
3. **`leyyo migrate` in the application's own folder of a monorepo** (nvl-t679) stops with
   `leyyo.cli.start.which-app`: `Several applications; pick one with -w: leyyo, nest, suite,
leyyo, nest, suite, ...`. Up to `@leyyo/cli` 2.0.166 its fix read `Name one with -w: leyyo run
-w leyyo.`, a short name that many workspaces of this repository share; since 2.0.167 it names
   a full package name (`leyyo run -w @leyyo/nest-vs-leyyo-validation-leyyo.`), the first of the
   list, not the application of the folder it was typed in.
4. **Fixed in the README of `@leyyo/sql-migrate` 2.0.18: it says that the application imports
   the package** ("The tasks and the start switches exist once the application imports the
   package", with `import '@leyyo/sql-migrate';` in `src/main.ts` for an application whose steps
   are SQL files only; read). Up to 2.0.17 its examples imported the package only for steps in
   code, and the line was found in the package's source.
5. **A schema that is ahead is warned about only when the migrations run in that process**
   (nvl-t675): a pod of the older image started without `SQL_MIGRATE_ON_START` says nothing.

## Left as it is, on purpose

- **Forward only, no `down`.** `@leyyo/sql-migrate` follows Flyway's model, as its README says:
  each step runs once and a mistake is fixed with a new step. A `down` does not bring back the
  data of a dropped column either (nvl-t671: `color` comes back as `null`s), and the step that
  fixes forward is the one the team reviews and runs in every environment.
- **No generator and no drift check.** The steps are SQL against `@leyyo/sql`, which has no model
  of the tables, so there is nothing to diff the database with; an ORM is another package. The
  pending steps are listed by `leyyo migrate --dry-run`, as `migration:show` lists them
  (nvl-t1145), and a generated TypeORM file has to be read and corrected anyway (nvl-t663,
  nvl-t664).

## Not measured

- Prisma Migrate, the community row: `prisma migrate diff` ended with `Error in Schema engine:`
  and an empty message on this machine (the install scripts of `@prisma/engines` are not run in
  this repository), so nothing of it is in the tables.
- MySQL, SQL Server, Oracle and SQLite, where DDL and transactions behave differently on both
  sides.
- How long a waiting Leyyo pod waits for the lock (the README says the statement timeout, 5 min).
- `--transaction each` and `none` of the TypeORM CLI, and TypeORM's `logging` turned on.
- Seeds, and steps in code (`migrations.define`).
- A migration that takes long while requests come in, and zero-downtime orders of release
  (expand, migrate, contract).
