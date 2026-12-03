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
🟩 soft-delete
🟩 typeorm
🟩 postgresql

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-soft-delete-nest

Soft delete and restore: the NestJS applications of the topic: NestJS 12 on Express with
`@nestjs/typeorm`, one entry point per row.

```sh
npm run build -w @leyyo/nest-vs-leyyo-soft-delete-nest
npm start -w @leyyo/nest-vs-leyyo-soft-delete-nest   # dist/main.js; PORT, 7262 by default; SQL_POSTGRES_*
```

| Entry point (`src/*.main.ts`) | What it has                                                                                                             |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `main`                        | `@DeleteDateColumn` on `Bike`; a service with `softDelete`, `restore`, `find({ withDeleted })` and `delete`; `/later/*` |
| `dataui`                      | the same entity on `@dataui/crud` and `@dataui/crud-typeorm` with `query: { softDelete: true }`                         |

The connection is read from `SQL_POSTGRES_HOST`, `_PORT`, `_DATABASE`, `_USER` and `_PASSWORD`,
the keys the Leyyo application reads. The tables live in the schema `nvl_soft_delete_nest`, which
the suite creates; TypeORM makes them at the start (`synchronize: true`).

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
