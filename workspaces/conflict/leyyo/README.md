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

                                 ░████░██░██            ░██
                                ░██   ░██               ░██
 ░███████  ░███████ ░████████░████████░██░██ ░███████░████████
░██    ░██░██    ░██░██    ░██  ░██   ░██░██░██    ░██  ░██
░██       ░██    ░██░██    ░██  ░██   ░██░██░██         ░██
░██    ░██░██    ░██░██    ░██  ░██   ░██░██░██    ░██  ░██
 ░███████  ░███████ ░██    ░██  ░██   ░██░██ ░███████    ░████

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
🟩 conflict
🟩 postgres

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-conflict-leyyo

A unique conflict: the Leyyo application of the topic: Leyyo on the `node:http` server and
`@leyyo/sql` with its PostgreSQL driver, one entry point per row.

```sh
npm run build -w @leyyo/nest-vs-leyyo-conflict-leyyo
npm start -w @leyyo/nest-vs-leyyo-conflict-leyyo   # dist/main.js; PRJ_PORT, 7261 by default; SQL_POSTGRES_*
```

| Entry point (`src/*.main.ts`) | What it has                                                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `main`                        | `POST /customers` and `PATCH /customers/:id` on a repository of two statements; no code for a taken value     |
| `named`                       | the same routes on a service that catches `SqlDuplicateError` and throws `FieldTakenError({ entity, field })` |
| `mapped`                      | the routes of `main` and one `pipeline.mapError(SqlDuplicateError, ...)`                                      |

The connection is `SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach()`: it reads
`SQL_POSTGRES_HOST`, `_PORT`, `_USER`, `_PASSWORD` and `_DATABASE`, and opens on the first
statement. The table `nvl_conflict.customers` is created by the suite.

The suite of the topic, `../suite`, runs it next to the other framework's applications; the
results are in `../README.md`.
