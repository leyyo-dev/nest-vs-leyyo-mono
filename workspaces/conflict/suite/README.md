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
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 conflict

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-conflict

A unique conflict, NestJS next to Leyyo: a duplicate email on a real PostgreSQL, and what TypeORM, Prisma and @leyyo/sql answer, leak and log.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), create
the schema `nvl_conflict` with its one table, start the seven entry points from their builds, each
in a process of its own on a free port, and assert what each answered and wrote. The schema is
dropped when the suite ends.

```sh
NVL_CONFLICT_PG_HOST=127.0.0.1 NVL_CONFLICT_PG_PORT=35432 NVL_CONFLICT_PG_USER=... \
  NVL_CONFLICT_PG_PASSWORD=... NVL_CONFLICT_PG_DATABASE=... npm test -w @leyyo/nest-vs-leyyo-conflict
```

It needs a PostgreSQL; without `NVL_CONFLICT_PG_HOST` every test is skipped. The suite hands the
connection to the applications as `SQL_POSTGRES_*` (Leyyo) and `DATABASE_*` (NestJS).

| File                    | What                                                                         | Scenarios            |
| ----------------------- | ---------------------------------------------------------------------------- | -------------------- |
| `test/conflict.test.ts` | the answer, the log, which key is named, a race and an update, in seven rows | nvl-t302 to nvl-t318 |

The results, the lines and what was not measured are in `../README.md`.
