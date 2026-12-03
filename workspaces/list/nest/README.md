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

░██                                               ░██░██            ░██
░██                                               ░██               ░██
░██ ░███████ ░██    ░██░██    ░██ ░███████        ░██░██ ░███████░████████
░██░██    ░██░██    ░██░██    ░██░██    ░██░██████░██░██░██         ░██
░██░█████████░██    ░██░██    ░██░██    ░██       ░██░██ ░███████   ░██
░██░██       ░██   ░███░██   ░███░██    ░██       ░██░██       ░██  ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████        ░██░██ ░███████    ░████
                    ░██       ░██
              ░███████  ░███████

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
🟩 list

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-list-nest

A list endpoint with paging, filters and sort: the NestJS application of the topic, on Express.
The 25 customers of the shop are kept in memory; the `nestjs-paginate` row keeps them in SQLite
in memory (sql.js), with no file and no server.

```sh
npm run build -w @leyyo/nest-vs-leyyo-list-nest
npm start -w @leyyo/nest-vs-leyyo-list-nest   # dist/main.js; PORT
node dist/paginate.main.js                    # in this folder: another row
```

| Entry point (`src/*.main.ts`) | What                                                                                                                             |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `main`                        | hand-written (`src/customers`): a query DTO and a filter DTO with class-validator, an allow-list, a check of operator and values |
| `naive.main`                  | as first written (`src/naive`): `DefaultValuePipe` and `ParseIntPipe` for the window, a filter whose field names are any text    |
| `paginate.main`               | `nestjs-paginate` on TypeORM (`src/paginate`); `PAGINATE_THROW=true` sets its `throwOnInvalidFilter`                             |

Each serves its OpenAPI document at `/docs-json` (`src/shop/docs.ts`).

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
