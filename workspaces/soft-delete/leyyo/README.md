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
░██ ░███████ ░██    ░██░██    ░██ ░███████
░██░██    ░██░██    ░██░██    ░██░██    ░██
░██░█████████░██    ░██░██    ░██░██    ░██
░██░██       ░██   ░███░██   ░███░██    ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████
                    ░██       ░██
              ░███████  ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 soft-delete
🟩 postgresql

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-soft-delete-leyyo

Soft delete and restore: the Leyyo application of the topic: Leyyo on the `node:http` server, the
bikes and rentals as entities of `@leyyo/entity` in PostgreSQL (`@leyyo/record-postgres`), served
by the standard routes of `@leyyo/entity-http`.

```sh
npm run build -w @leyyo/nest-vs-leyyo-soft-delete-leyyo
npm start -w @leyyo/nest-vs-leyyo-soft-delete-leyyo   # dist/main.js; PRJ_PORT, 7261 by default; SQL_POSTGRES_*
```

| Entry point (`src/*.main.ts`) | What it has                                                                                                                      |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `main`                        | `/bikes` and `/rentals` from `EntityController`; `/later/*`, the routes added later                                              |
| `staff`                       | `main` with a security provider: the caller `staff` (`User-Id`) holds `velo.shop.Bike:trash`, which `GET /bikes/trash` asks for  |
| `lazy`                        | the bikes alone, with a repository that is `@Injectable()` without `eager` and that nothing injects; starts in every environment |

The connection is read from `SQL_POSTGRES_HOST`, `_PORT`, `_DATABASE`, `_USER` and `_PASSWORD`.
The tables live in the schema `nvl_soft_delete_leyyo`, which the suite creates; with
`DEPLOY_ENV=development` the entity store makes its tables and indexes at the start, elsewhere
`leyyo run entity.schema` does.

| Folder    | What                                                                                                           |
| --------- | -------------------------------------------------------------------------------------------------------------- |
| `bikes`   | the entity, its repository, its API (`filter`, `trash`, `list`, `create`, `one`, `patch`, `remove`, `recover`) |
| `rentals` | an entity with a relation to a bike                                                                            |
| `later`   | a permanent delete, two reads through the repository, and SQL by hand on the store's tables                    |
| `staff`   | the security provider of `staff.main.ts`                                                                       |
| `shop`    | the store, the server, the `User-Id` header as the caller's user                                               |

The suite of the topic, `../suite`, runs it next to the other framework's applications; the
results are in `../README.md`.
