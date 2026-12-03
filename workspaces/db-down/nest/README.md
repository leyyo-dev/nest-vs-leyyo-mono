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
🟩 db-down
🟩 postgresql

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-db-down-nest

The database down: the NestJS application of the topic: NestJS 12 on Express, the bikes on
PostgreSQL through `@nestjs/typeorm` as the "Database" page sets it up, the probes of
`@nestjs/terminus` as the "Health checks" page writes them; Prisma is a row of its own.

```sh
npm run build -w @leyyo/nest-vs-leyyo-db-down-nest   # runs `prisma generate` first
npm start -w @leyyo/nest-vs-leyyo-db-down-nest       # dist/main.js; PORT, 7262 by default
node dist/prisma.main.js                             # in this folder: another entry point
```

It reads `SQL_POSTGRES_HOST`, `_PORT`, `_DATABASE`, `_USER` and `SQL_POSTGRES_PASSWORD=...`, the
keys of the Leyyo application, and `SAMPLE_SCHEMA`, the schema of the table `bikes`
(`nvl_db_down` by default).

| Entry point (`src/*.main.ts`) | Row                                                                                                                                                               |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `main`                        | TypeORM with `TerminusModule`; `DATABASE_RETRY_ATTEMPTS`, `DATABASE_RETRY_DELAY_MS` and `DATABASE_MANUAL_INITIALIZATION=true` set the options of `forRoot` by env |
| `bare.main`                   | TypeORM without the health module: readiness not wired                                                                                                            |
| `prisma.main`                 | Prisma with `TerminusModule` and its `PrismaHealthIndicator`                                                                                                      |

Routes: `GET /bikes` and `GET /bikes/count` (a statement of two seconds; TypeORM rows) need the
database, `GET /about` does not; the probes are `/health` (readiness) and `/health/live`.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
