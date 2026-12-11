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
🟩 history
🟩 audit
🟩 postgresql

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-history-leyyo

The history of a record: the Leyyo application of the topic: Leyyo on the `node:http` server, the bikes of the shop in `@leyyo/entity` on PostgreSQL, their record events kept by a handler of the outbox (`EntityOutbox` of `@leyyo/entity/outbox`).

```sh
npm run build -w @leyyo/nest-vs-leyyo-history-leyyo
LEYYO_TASK=entity.schema node dist/main.js           # in this folder: the tables of the entity store
npm start -w @leyyo/nest-vs-leyyo-history-leyyo      # dist/main.js; PRJ_PORT, 7261 by default
```

It needs a PostgreSQL (`SQL_POSTGRES_HOST`, `_PORT`, `_DATABASE`, `_USER`, `SQL_POSTGRES_PASSWORD=...`),
the schema `nvl_history` with the table `histories` (the suite makes it; the task above makes
`protection_keys` with the tables of the entities), `SECURITY_JWT_SECRET` and `PROTECT_MASTER_KEYS`.

| File                              | What it is                                                                 |
| --------------------------------- | -------------------------------------------------------------------------- |
| `src/bike.ts`, `src/bike.repo.ts` | the entity (`@InHistory`, `@Pii`, `@Unique`) and its repository            |
| `src/bikes.controller.ts`         | create, read, change, delete                                               |
| `src/later.controller.ts`         | the writes a team adds later: many bikes, two together, a statement, by id |
| `src/stock.job.ts`                | a write nobody called, at the ready stage                                  |
| `src/history-keeper.ts`           | the outbox handler that keeps the record events as rows                    |
| `src/history.controller.ts`       | `GET /bikes/:id/history`                                                   |
| `src/main.ts`                     | the store, the key ring, the token check, the user of a write, the outbox  |

The suite of the topic, `../suite`, runs it next to the other framework's applications; the
results are in `../README.md`.
