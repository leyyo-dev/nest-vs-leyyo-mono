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
🟩 history
🟩 audit
🟩 typeorm
🟩 nestjs-cls
🟩 postgresql

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-history-nest

The history of a record: the NestJS applications of the topic: NestJS 12 on Express with `@nestjs/typeorm` on PostgreSQL, one entry point per row.

```sh
npm run build -w @leyyo/nest-vs-leyyo-history-nest
npm start -w @leyyo/nest-vs-leyyo-history-nest   # dist/main.js; PORT
node dist/subscriber.main.js                     # in this folder: any other row
```

It needs a PostgreSQL (`SQL_POSTGRES_HOST`, `_PORT`, `_DATABASE`, `_USER`, `SQL_POSTGRES_PASSWORD=...`)
with the schema `nvl_history` (the suite makes it; the tables come from `synchronize`) and
`JWT_SECRET`.

| Entry point (`src/*.ts`) | Row                                                                                             |
| ------------------------ | ----------------------------------------------------------------------------------------------- |
| `main`                   | as documented: `@CreateDateColumn`, `@UpdateDateColumn`, `@VersionColumn`; no history           |
| `subscriber.main`        | a hand-written TypeORM subscriber, the user from `nestjs-cls`                                   |
| `audit.main`             | `@nest-toolbox/typeorm-audit-log` as its README sets it up; stops at start on purpose           |
| `audit-patched.main`     | the same package with the two changes it takes to run (`src/audit/data-source-token.module.ts`) |

`src/shop/` is the shop every row shares (entity, DTOs, service, controllers, the job).

The suite of the topic, `../suite`, runs them next to the other framework's application; the
results are in `../README.md`.
