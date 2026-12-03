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

                       ░████   ░██
                      ░██      ░██
 ░███████  ░███████░████████░████████
░██       ░██    ░██  ░██      ░██
 ░███████ ░██    ░██  ░██      ░██
       ░██░██    ░██  ░██      ░██
 ░███████  ░███████   ░██       ░████

       ░██          ░██            ░██
       ░██          ░██            ░██
 ░████████ ░███████ ░██ ░███████░████████░███████
░██    ░██░██    ░██░██░██    ░██  ░██  ░██    ░██
░██    ░██░█████████░██░█████████  ░██  ░█████████
░██   ░███░██       ░██░██         ░██  ░██
 ░█████░██ ░███████ ░██ ░███████    ░████░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 soft-delete
🟩 postgresql

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-soft-delete

Soft delete and restore, NestJS next to Leyyo: delete, read, list, relations, unique values, trash
and restore on a real PostgreSQL, and what shows a deleted row when a step is forgotten.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), create
the schemas `nvl_soft_delete_leyyo` and `nvl_soft_delete_nest`, start the three rows from their
builds, each in a process of its own on a free port, and assert what each answered and what
PostgreSQL holds. Both schemas are dropped when the suite ends.

```sh
SQL_POSTGRES_HOST=127.0.0.1 SQL_POSTGRES_PORT=35432 SQL_POSTGRES_DATABASE=... \
  SQL_POSTGRES_USER=... SQL_POSTGRES_PASSWORD=... npm test -w @leyyo/nest-vs-leyyo-soft-delete
```

It needs the container `ly-postgres` of the leyyo catalog and the `SQL_POSTGRES_*` keys; without
`SQL_POSTGRES_HOST` every test is skipped.

| File                       | What                                                                    | Scenarios            |
| -------------------------- | ----------------------------------------------------------------------- | -------------------- |
| `test/soft-delete.test.ts` | the steps of a soft delete in three rows, the partial index, the code   | nvl-t622 to nvl-t641 |
| `test/rows.ts`             | the same steps with the address and method of each row; the line counts |                      |

The results, the lines and what was not measured are in `../README.md`.
