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
🟩 conflict
🟩 typeorm
🟩 prisma
🟩 postgres

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-conflict-nest

A unique conflict: the NestJS applications of the topic: NestJS 12 on Express, with TypeORM and
with Prisma, one entry point per row.

```sh
npm run build -w @leyyo/nest-vs-leyyo-conflict-nest   # prisma generate, then tsc
npm start -w @leyyo/nest-vs-leyyo-conflict-nest   # dist/main.js; PORT, 7262 by default; DATABASE_*
```

| Entry point (`src/*.main.ts`) | What it has                                                                                                |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `main`                        | `@nestjs/typeorm` as the "Database" page sets it up; `POST /customers` and `PATCH /customers/:id`          |
| `typeorm-filter`              | the same module with a global filter for `QueryFailedError` that answers 409 for PostgreSQL's code `23505` |
| `prisma`                      | `PrismaService` as the "Prisma" recipe writes it, on `@prisma/adapter-pg`; the same routes                 |
| `prisma-filter`               | the same module with a global filter for `Prisma.PrismaClientKnownRequestError` and the code `P2002`       |

The connection is read from `DATABASE_HOST`, `_PORT`, `_USER`, `_PASSWORD` and `_NAME`; the table
`nvl_conflict.customers` is created by the suite, so TypeORM runs with `synchronize: false` and
Prisma migrates nothing.

`prisma generate` writes the client of `prisma/schema.prisma` to `src/prisma/dist/`, which git,
ESLint and Prettier skip like every `dist/`; `npm run build` and `npm run x:type` run it first. It
needs no database.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
