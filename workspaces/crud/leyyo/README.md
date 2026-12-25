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

                                   ░██
                                   ░██
 ░███████ ░██░████░██    ░██ ░████████
░██    ░██░███    ░██    ░██░██    ░██
░██       ░██     ░██    ░██░██    ░██
░██    ░██░██     ░██   ░███░██   ░███
 ░███████ ░██      ░█████░██ ░█████░██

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
🟩 crud

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-crud-leyyo

A CRUD endpoint and its changes: the Leyyo application of the topic: Leyyo on the `node:http`
server, the bike service in one folder per state and the sales desk that calls it.

```sh
npm run build -w @leyyo/nest-vs-leyyo-crud-leyyo
npm start -w @leyyo/nest-vs-leyyo-crud-leyyo   # dist/server.v1.main.js; PORT
DI_RECORDS_MISSING_REASON='...' node dist/server.color.main.js   # in this folder: any other state
```

The build has no `leyyo gen`: the five states of the bike service live in one package and each
declares its types under the same FQNs (`velo.shop.BikeRecord` in each `server` folder),
which is the scenario (one service at five points of its history, run side by side). `leyyo gen`
refuses that with `leyyo.cli.gen.open` (`velo.shop.BikeRecord is declared in src/cents/server/bike.record.ts
too`), and one `types.json` could not hold five versions of one FQN anyway. Since `@leyyo/core`
2.0.295 (not on 2.0.282) a deployed application without that file stops its start with
`leyyo.core.di.records.missing`, so `npm start` states the reason in `DI_RECORDS_MISSING_REASON`
(no `inject()` cycles, every DTO declares its fields), the documented way out. The suite runs
the entry points with `NODE_ENV=test`, where the check does not apply.

| Entry point (`src/*.main.ts`) | What                                                                  |
| ----------------------------- | --------------------------------------------------------------------- |
| `server.v1`                   | the bike service as first written (`src/v1`): contract and server     |
| `server.color`                | `Bike.color` added in every place (`src/color`)                       |
| `server.forgot-answer`        | `color` without its field in the answer DTO                           |
| `server.forgot-field`         | `color` in the body of `POST` without `@Field`                        |
| `server.cents`                | `price` renamed to `priceCents` (`src/cents`)                         |
| `client`                      | the sales desk (`src/client`), built against the contract of `src/v1` |

`src/assets/unbuilt/forgot-new` and `forgot-record` are the `color` state with one place left as
it was; they do not compile, which is what the suite asserts with their own `tsconfig.json`.
`tsconfig.contract-color.json` and `tsconfig.contract-cents.json` type-check the unchanged desk
against the contract of another state (the `#bike-api` import of `package.json`).
`src/assets/frontend/bike-card.ts` is the front end, checked against generated types.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
