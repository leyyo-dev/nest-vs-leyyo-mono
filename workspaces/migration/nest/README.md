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
░████████  ░███████  ░███████░████████
░██    ░██░██    ░██░██         ░██
░██    ░██░█████████ ░███████   ░██
░██    ░██░██              ░██  ░██
░██    ░██ ░███████  ░███████    ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 migration
🟩 typeorm
🟩 postgresql

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-migration-nest

A migration after a schema change: the NestJS application of the topic: NestJS 12 on Express with
`@nestjs/typeorm`, and the migrations of TypeORM run by its CLI as the NestJS and TypeORM
documentation tell.

```sh
npm run build -w @leyyo/nest-vs-leyyo-migration-nest
npm run typeorm -w @leyyo/nest-vs-leyyo-migration-nest -- migration:run   # typeorm -d dist/data-source.js; SQL_POSTGRES_*
npm start -w @leyyo/nest-vs-leyyo-migration-nest                          # dist/main.js; PORT, 7262 by default
```

| Entry point (`src/*main.ts`) | What it has                                                                       |
| ---------------------------- | --------------------------------------------------------------------------------- |
| `main`                       | release 2: the entity with `priceCents` and `currency`, `synchronize: false`      |
| `run.main`                   | release 2 with `migrationsRun: true`: the pending migrations run when it starts   |
| `sync.main`                  | release 2 with `synchronize: true`                                                |
| `sync-defaults.main`         | `synchronize: true` and an entity whose new columns have defaults                 |
| `v1.main`                    | release 1, the code before the schema change: the entity with `price` and `color` |

`src/data-source.ts` is the data source of the CLI. `src/migrations` has `CreateBikes` (release 1)
and `PriceCentsCurrency` (release 2: what `migration:generate` wrote, corrected by hand so that the
rename is a rename). `src/broken` has a migration that fails at its second statement; the suite
copies it next to the others in a copy of the build.

The connection reads `SQL_POSTGRES_*`; the schema of `NVL_MIGRATION_SCHEMA` is its search path, so
the table `bikes` and the history `migrations` live in the schema of a scenario.

The suite of the topic, `../suite`, runs it next to the other framework's application; the results
are in `../README.md`.
