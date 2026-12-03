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

░██                                                                ░██░██
░██                                                                ░██░██
░██ ░███████ ░██    ░██░██    ░██ ░███████         ░███████  ░████████░██    ░██
░██░██    ░██░██    ░██░██    ░██░██    ░██░██████░██       ░██    ░██░██   ░██
░██░█████████░██    ░██░██    ░██░██    ░██        ░███████ ░██    ░██░███████
░██░██       ░██   ░███░██   ░███░██    ░██              ░██░██   ░███░██   ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████         ░███████  ░█████░██░██    ░██
                    ░██       ░██
              ░███████  ░███████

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
 ░███████ ░██░████░████████ ░███████ ░██░████░███████
░██    ░██░███   ░██    ░██░██    ░██░███   ░██
░██    ░██░██    ░██    ░██░█████████░██     ░███████
░██    ░██░██    ░██   ░███░██       ░██           ░██
 ░███████ ░██     ░█████░██ ░███████ ░██     ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo velo sdk microservice

🟦 typescript

🟥 x-bare-app x-mr-child

# @leyyo/nest-vs-leyyo-sdk-leyyo-orders

The Leyyo orders service of the Velo bike shop: it calls the inventory service through the SDK package that service publishes.

```sh
npm run build -w @leyyo/nest-vs-leyyo-sdk-leyyo-orders   # after the SDK package
PRJ_PORT=7263 INVENTORY_REMOTE_BASE_URL=http://127.0.0.1:7261 node dist/main.js   # in this folder
```

| Entry points (`src/*.main.ts`) | What it is                                                                                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `main`                         | the orders service, which calls the inventory service through the SDK                                                                      |
| `regional`                     | a regional inventory, a third service: it serves the contract of the SDK and calls the central inventory at `UPSTREAM_BASE_URL` through it |

| Folder (`src/`) | Holds                                                                                    |
| --------------- | ---------------------------------------------------------------------------------------- |
| `client`        | `InventoryRemote` (`@Remote` on the contract of the SDK), its config, the provider setup |
| `orders`        | the controller: `POST /orders`, `GET /orders/availability/:sku`, `POST /orders/probe`    |
| `regional`      | the controller of the regional inventory and its remote                                  |
| `shop`          | the guard, the config, the language of a call and the setup of the HTTP server           |

`INVENTORY_REMOTE_TIMEOUT_MS` (3000) is the longest wait for the inventory. `node
--conditions=sdk-new-error dist/main.js` runs the same build on another installed version of the
SDK; `tsconfig.sdk-{version}.json` type-checks the unchanged source against it.

The suite of the topic, `../../suite`, runs it next to the other framework's application; the
results are in `../../README.md`.
