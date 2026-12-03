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

               ░██                            ░██   ░██
                                              ░██
░█████████████ ░██ ░████████░██░████░██████░████████░██ ░███████ ░████████
░██   ░██   ░██░██░██    ░██░███         ░██  ░██   ░██░██    ░██░██    ░██
░██   ░██   ░██░██░██    ░██░██     ░███████  ░██   ░██░██    ░██░██    ░██
░██   ░██   ░██░██░██   ░███░██    ░██   ░██  ░██   ░██░██    ░██░██    ░██
░██   ░██   ░██░██ ░█████░██░██     ░█████░██  ░████░██ ░███████ ░██    ░██
                         ░██
                   ░███████

░██
░██
░██ ░███████ ░██    ░██░██    ░██ ░███████
░██░██    ░██░██    ░██░██    ░██░██    ░██
░██░█████████░██    ░██░██    ░██░██    ░██
░██░██       ░██   ░███░██   ░███░██    ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████
                    ░██       ░██
              ░███████  ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 migration
🟩 postgresql

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-migration-leyyo

A migration after a schema change: the Leyyo application of the topic: Leyyo on the `node:http`
server, `@leyyo/sql` with its PostgreSQL driver and `@leyyo/sql-migrate`.

```sh
npm run build -w @leyyo/nest-vs-leyyo-migration-leyyo
leyyo migrate -w @leyyo/nest-vs-leyyo-migration-leyyo   # the task sql.migrate; SQL_POSTGRES_*
npm start -w @leyyo/nest-vs-leyyo-migration-leyyo       # dist/main.js; PRJ_PORT, 7261 by default
```

| Entry point (`src/*.main.ts`) | What it has                                                                       |
| ----------------------------- | --------------------------------------------------------------------------------- |
| `main`                        | release 2: `GET /bikes` reads `price_cents` and `currency`                        |
| `v1.main`                     | release 1, the code before the schema change: `GET /bikes` reads `price`, `color` |

The steps are the SQL files of `src/assets/migrations/postgres/main`: `V001__create_bikes.sql`
(release 1) and `V002__price_cents_currency.sql` (release 2, written by hand).
`src/assets/broken/V003__stock_and_broken.sql` is a step that fails at its second statement; the
suite copies it next to the others in a copy of the build. `SQL_MIGRATE_ON_START=true` applies the
pending steps at start.

The connection is `SqlPostgres.create().configure(SQL_POSTGRES_CONFIG)` with the schema of
`NVL_MIGRATION_SCHEMA` as its search path (`.native({ options })`), so the table `bikes` and the
history `leyyo_migrations` live in the schema of a scenario.

The suite of the topic, `../suite`, runs it next to the other framework's application; the results
are in `../README.md`.
