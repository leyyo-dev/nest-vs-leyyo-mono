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

░██                      ░██
░██                      ░██
░██ ░███████  ░███████░████████
░██░██    ░██░██         ░██
░██░██    ░██ ░███████   ░██
░██░██    ░██       ░██  ░██
░██ ░███████  ░███████    ░████

                           ░██           ░██
                           ░██           ░██
░██    ░██░████████  ░████████ ░██████░████████░███████
░██    ░██░██    ░██░██    ░██      ░██  ░██  ░██    ░██
░██    ░██░██    ░██░██    ░██ ░███████  ░██  ░█████████
░██   ░███░███   ░██░██   ░███░██   ░██  ░██  ░██
 ░█████░██░██░█████  ░█████░██ ░█████░██  ░████░███████
          ░██
          ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 lost-update

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-lost-update

A lost update, NestJS next to Leyyo: two writers of one bike on a real PostgreSQL, and what TypeORM, @leyyo/sql and @leyyo/entity lose, refuse and answer.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), create
the schema `nvl_lost_update` with its table `bikes`, start both applications from their builds
(and each once more with a statement timeout of 1 s), each in a process of its own on a free port,
and assert what each answered, stored and wrote. The schema is dropped when the suite ends.

```sh
SQL_POSTGRES_HOST=127.0.0.1 SQL_POSTGRES_PORT=35432 SQL_POSTGRES_USER=... \
  SQL_POSTGRES_PASSWORD=... SQL_POSTGRES_DATABASE=... npm test -w @leyyo/nest-vs-leyyo-lost-update
```

It needs a PostgreSQL; without `SQL_POSTGRES_HOST` every test is skipped. Both applications read
the same `SQL_POSTGRES_*` keys.

| File                       | What                                                                                              | Scenarios            |
| -------------------------- | ------------------------------------------------------------------------------------------------- | -------------------- |
| `test/lost-update.test.ts` | `PUT`, `PATCH`, a delete, 20 sales and 20 writers at once, a locked row, in the rows of each side | nvl-t702 to nvl-t721 |

The results, the lines and what was not measured are in `../README.md`.
