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

░██       ░██            ░██
░██                      ░██
░████████ ░██ ░███████░████████░███████ ░██░████░██    ░██
░██    ░██░██░██         ░██  ░██    ░██░███    ░██    ░██
░██    ░██░██ ░███████   ░██  ░██    ░██░██     ░██    ░██
░██    ░██░██       ░██  ░██  ░██    ░██░██     ░██   ░███
░██    ░██░██ ░███████    ░████░███████ ░██      ░█████░██
                                                       ░██
                                                 ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 history
🟩 audit
🟩 postgresql

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/vs-nest-history

The history of a record, NestJS next to Leyyo: who changed a bike, when, and what.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), make
the schema `nvl_history`, run Leyyo's deploy step `entity.schema` on it (its dry run first, which shows the plan and makes nothing), start every row from its build in a process of its own on a free port,
and assert what it answered and what it wrote to the database. The schema is dropped at the end.

```sh
SQL_POSTGRES_HOST=127.0.0.1 SQL_POSTGRES_PORT=35432 SQL_POSTGRES_DATABASE=... \
  SQL_POSTGRES_USER=... SQL_POSTGRES_PASSWORD=... npm test -w @leyyo/vs-nest-history
```

It needs a PostgreSQL; without `SQL_POSTGRES_HOST` every test is skipped.

| File                   | Scenarios                       |
| ---------------------- | ------------------------------- |
| `test/history.test.ts` | nvl-t642 to nvl-t659, nvl-t1151 |

The results, the messages and what was not measured are in `../README.md`.
