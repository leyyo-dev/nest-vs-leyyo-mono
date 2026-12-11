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

░██                                                      ░██░██
░██                                                      ░██░██
░██ ░███████ ░██    ░██░██    ░██ ░███████         ░████████░████████
░██░██    ░██░██    ░██░██    ░██░██    ░██░██████░██    ░██░██    ░██
░██░█████████░██    ░██░██    ░██░██    ░██       ░██    ░██░██    ░██
░██░██       ░██   ░███░██   ░███░██    ░██       ░██   ░███░███   ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████         ░█████░██░██░█████
                    ░██       ░██
              ░███████  ░███████

       ░██
       ░██
 ░████████ ░███████ ░██    ░██    ░██░████████
░██    ░██░██    ░██░██    ░██    ░██░██    ░██
░██    ░██░██    ░██ ░██  ░████  ░██ ░██    ░██
░██   ░███░██    ░██  ░██░██ ░██░██  ░██    ░██
 ░█████░██ ░███████    ░███   ░███   ░██    ░██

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
🟩 db-down
🟩 postgresql

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-db-down-leyyo

The database down: the Leyyo application of the topic: Leyyo on the `node:http` server, the bikes
on PostgreSQL through `@leyyo/sql-postgres`, the probes of `@leyyo/app-infra`.

```sh
npm run build -w @leyyo/nest-vs-leyyo-db-down-leyyo
npm start -w @leyyo/nest-vs-leyyo-db-down-leyyo   # dist/main.js; PRJ_PORT, 7261 by default
node dist/optional.main.js                        # in this folder: another entry point
```

It reads `SQL_POSTGRES_HOST`, `_PORT`, `_DATABASE`, `_USER` and `SQL_POSTGRES_PASSWORD=...`, and
`SAMPLE_SCHEMA`, the schema of the table `bikes` (`nvl_db_down` by default).

| Entry point (`src/*.main.ts`) | Row                                                                                                                                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `main`                        | the defaults; `SQL_POSTGRES_EAGER=true`, `CONNECTIONS_START_TRIES` (how often the eager connection is tried at start, 6 by default, over 15.5 to 31 s) and `INFRA_CRITICAL_REQUIRED=true` by env |
| `optional.main`               | the connection marked `.optional()`                                                                                                                                                              |
| `bare.main`                   | without `@leyyo/app-infra`: readiness not wired                                                                                                                                                  |

Routes: `GET /bikes` and `GET /bikes/count` (a statement of two seconds) need the database,
`GET /about` does not; the probes are `/infra/live`, `/infra/startup` and `/infra/ready`.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
