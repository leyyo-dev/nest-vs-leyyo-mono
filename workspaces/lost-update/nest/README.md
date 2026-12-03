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

░██                      ░██
░██                      ░██
░██ ░███████  ░███████░████████
░██░██    ░██░██         ░██
░██░██    ░██ ░███████   ░██
░██░██    ░██       ░██  ░██
░██ ░███████  ░███████    ░████

                           ░██           ░██
                           ░██           ░██
░██    ░██░████████  ░████████ ░██████░████████░███████
░██    ░██░██    ░██░██    ░██      ░██  ░██  ░██    ░██
░██    ░██░██    ░██░██    ░██ ░███████  ░██  ░█████████
░██   ░███░███   ░██░██   ░███░██   ░██  ░██  ░██
 ░█████░██░██░█████  ░█████░██ ░█████░██  ░████░███████
          ░██
          ░██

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
🟩 lost-update
🟩 typeorm
🟩 postgres

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-lost-update-nest

A lost update: the NestJS application of the topic: NestJS 12 on Express with `@nestjs/typeorm`
and TypeORM, as the "Database" page sets it up. One entry point; each row has its own path.

```sh
npm run build -w @leyyo/nest-vs-leyyo-lost-update-nest
npm start -w @leyyo/nest-vs-leyyo-lost-update-nest   # dist/main.js; PORT, 7262 by default; SQL_POSTGRES_*
```

| Path                             | Folder          | What it has                                                                                                               |
| -------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `/saved/bikes`                   | `src/saved`     | `GET`, `PUT` (`repository.save`), `PATCH` (`update`), `DELETE`, `POST /:id/sell` (read, then save), `/:id/sell-atomic`    |
| `/versioned/bikes`               | `src/versioned` | the entity with `@VersionColumn`: `PUT` through `save`, and a sale with a read and a save                                 |
| `/versioned/bikes/:id/by-update` | `src/versioned` | the same `PUT` through `update()`                                                                                         |
| `/versioned/bikes/:id/by-lock`   | `src/versioned` | the same `PUT` after a read with `lock: { mode: 'optimistic', version }`                                                  |
| `/checked/bikes`                 | `src/checked`   | `PUT` and `DELETE` with a check written by hand: `update({ id, version }, ...)`, `ConflictException` when `affected` is 0 |
| `/locked/bikes`                  | `src/locked`    | `POST /:id/sell` in `dataSource.transaction` with `lock: { mode: 'pessimistic_write' }`                                   |

The connection is read from the same `SQL_POSTGRES_HOST`, `_PORT`, `_USER`, `_PASSWORD` and
`_DATABASE` keys the Leyyo side reads; `SQL_POSTGRES_STATEMENT_TIMEOUT_MS` becomes
`extra: { statement_timeout }` of TypeORM. The table `nvl_lost_update.bikes` is created by the
suite, so TypeORM runs with `synchronize: false`.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
