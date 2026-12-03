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
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 migration
🟩 postgresql

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-migration

A migration after a schema change, NestJS next to Leyyo: a required column, a renamed column and a
dropped one on a table with rows.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), make
changed copies of the builds in `../.run-*` (a release without its newest migration, one with a
broken step, one with an edited step; removed at the end), and run the TypeORM CLI, the Leyyo task
and the applications as processes of their own.

```sh
npm test -w @leyyo/nest-vs-leyyo-migration
```

It needs the container `ly-postgres` of the leyyo catalog and the `SQL_POSTGRES_*` keys; without
`SQL_POSTGRES_HOST` every scenario is skipped. Each scenario works in a schema of its own,
`nvl_migration_{run}_{n}`, dropped at the end.

The tables of what each side did are in `../README.md`.
