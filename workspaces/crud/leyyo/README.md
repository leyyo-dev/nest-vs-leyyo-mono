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
npm start -w @leyyo/nest-vs-leyyo-crud-leyyo   # dist/server.v1.main.js; PRJ_PORT
node dist/server.color.main.js                 # in this folder: any other state
```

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
