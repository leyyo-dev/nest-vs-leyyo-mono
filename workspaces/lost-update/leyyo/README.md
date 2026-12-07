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
🟩 lost-update
🟩 postgres

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-lost-update-leyyo

A lost update: the Leyyo application of the topic: Leyyo on the `node:http` server, `@leyyo/sql`
with its PostgreSQL driver, and `@leyyo/entity` with `@leyyo/entity-http` on the entity store of
the same connection. One entry point; each row has its own path.

```sh
npm run build -w @leyyo/nest-vs-leyyo-lost-update-leyyo
npm start -w @leyyo/nest-vs-leyyo-lost-update-leyyo   # dist/main.js; PRJ_PORT, 7261 by default; SQL_POSTGRES_*
```

| Path             | Folder        | What it has                                                                                                                              |
| ---------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `/plain/bikes`   | `src/plain`   | `GET`, `PUT`, `PATCH`, `DELETE`, `POST /:id/sell` (read, then write) and `/:id/sell-atomic`, on statements; no check                     |
| `/checked/bikes` | `src/checked` | `PUT` and `DELETE` that name the version read: `UPDATE ... WHERE version = $2`, `StaleBikeError` (409) when no row matched               |
| `/locked/bikes`  | `src/locked`  | `POST /:id/sell` in a `@Transactional()` method that reads with `FOR UPDATE`                                                             |
| `/entity/bikes`  | `src/entity`  | `EntityController(BikeApi, Bike)`: create, `GET`, `PUT`, `PATCH`, `DELETE` with `ETag`, `If-Match` and `?revision`; two own sales        |
| `/strict/bikes`  | `src/entity`  | `EntityController(StrictBikeApi, Bike)`: `PUT`, `PATCH`, `DELETE` of the same bikes with `requireRevision: true`, 428 without a revision |

The connection is `SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach()` and the entity
store `PostgresRecordStore.create().database('main').schema('nvl_lost_update').attach()`. The
table `nvl_lost_update.bikes` is created by the suite; the tables of the entity store
(`entity_bikes`, `outbox`) by the entity layer at the start, with `DEPLOY_ENV=development`.
`SALE_PAUSE_MS` makes the two sales of the entity row wait between their read and their write, so
the suite can send a second sale in between; it is 0 by default.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
