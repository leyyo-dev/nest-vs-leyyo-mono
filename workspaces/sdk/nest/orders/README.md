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
░████████  ░███████  ░███████░████████
░██    ░██░██    ░██░██         ░██
░██    ░██░█████████ ░███████   ░██
░██    ░██░██              ░██  ░██
░██    ░██ ░███████  ░███████    ░████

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

🟩 leyyo velo nestjs sdk microservice

🟦 typescript

🟥 x-nest-app x-mr-child

# @leyyo/nest-vs-leyyo-sdk-nest-orders

The NestJS orders service of the Velo bike shop: it calls the inventory service through the shared library that service publishes, and through its nestia SDK.

```sh
npm run build -w @leyyo/nest-vs-leyyo-sdk-nest-orders   # after the SDK package and the inventory
PORT=7264 INVENTORY_REMOTE_BASE_URL=http://127.0.0.1:7262 node dist/main.js          # in this folder
PORT=7264 INVENTORY_REMOTE_BASE_URL=http://127.0.0.1:7262 node dist/nestia/main.js   # the nestia row
```

| Entry points (`src/*.main.ts`, `src/assets/nestia/*.main.ts`) | What it is                                                                                                                    |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `main`                                                        | the orders service, which calls the inventory service                                                                         |
| `regional`                                                    | a regional inventory, a third service: it serves the routes of the inventory and calls the central one at `UPSTREAM_BASE_URL` |

| Folder (`src/`) | Holds                                                                                                             |
| --------------- | ----------------------------------------------------------------------------------------------------------------- |
| `orders`        | the controller on `InventoryClient` of the shared library, its DTO and answer types                               |
| `regional`      | the controller and the module of the regional inventory                                                           |
| `assets/nestia` | the nestia row: the same two services on the generated SDK (`@leyyo/nest-vs-leyyo-sdk-nest-inventory-sdk/nestia`) |

`INVENTORY_REMOTE_TIMEOUT_MS` (3000) is the longest wait for the inventory.
`tsconfig.sdk-{version}.json` type-checks the unchanged source against another version of the
shared library, `tsconfig.nestia.sdk-{version}.json` the nestia row against another generated SDK.

The suite of the topic, `../../suite`, runs it next to the other framework's application; the
results are in `../../README.md`.
