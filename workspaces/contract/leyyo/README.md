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

                                ░██                               ░██
                                ░██                               ░██
 ░███████  ░███████ ░████████░████████░██░████░██████  ░███████░████████
░██    ░██░██    ░██░██    ░██  ░██   ░███         ░██░██    ░██  ░██
░██       ░██    ░██░██    ░██  ░██   ░██     ░███████░██         ░██
░██    ░██░██    ░██░██    ░██  ░██   ░██    ░██   ░██░██    ░██  ░██
 ░███████  ░███████ ░██    ░██   ░████░██     ░█████░██░███████    ░████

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
🟩 contract

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-contract-leyyo

An HTTP API contract and its client: the Leyyo stock service and the service that calls it, both on the `node:http` server; the client sends through `@leyyo/http-fetch`.

```sh
npm run build -w @leyyo/nest-vs-leyyo-contract-leyyo
npm start -w @leyyo/nest-vs-leyyo-contract-leyyo   # dist/server.v1.main.js; PRJ_PORT, 7261 by default
PRJ_PORT=7263 STOCK_REMOTE_BASE_URL=http://127.0.0.1:7261 node dist/client.main.js   # in this folder: the desk
```

| Entry points (`src/*.main.ts`)                        | What it is                                                       |
| ----------------------------------------------------- | ---------------------------------------------------------------- |
| `server.v1`                                           | the stock service as first written                               |
| `server.moved`, `.renamed`, `.required`, `.new-error` | the stock service after one change each                          |
| `client`                                              | the sales desk, which calls the stock service through `StockApi` |

| Folder (`src/`)    | Holds                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------- |
| `contract/{state}` | the `@HttpApi` contract of a state: `StockApi`, its DTOs and errors; a state keeps only what it changed |
| `server/{state}`   | the `@Controller()` that extends the contract of the state                                              |
| `client`           | `StockRemote` (`@Remote`), its config, the provider setup and the desk                                  |
| `shop`             | the stock book and the setup both services share                                                        |

The desk imports the contract as `#stock-api` (`imports` of `package.json`): the contract of
`v1`, or of another state under a condition (`node --conditions=contract-moved
dist/client.main.js`). `tsconfig.contract-{state}.json` type-checks the unchanged desk against
the contract of that state.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
