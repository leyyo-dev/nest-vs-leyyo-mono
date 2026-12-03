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

░██                                          ░██
                                             ░██
░██░████████ ░██    ░██ ░███████ ░████████░████████░███████ ░██░████░██    ░██
░██░██    ░██░██    ░██░██    ░██░██    ░██  ░██  ░██    ░██░███    ░██    ░██
░██░██    ░██ ░██  ░██ ░█████████░██    ░██  ░██  ░██    ░██░██     ░██    ░██
░██░██    ░██  ░██░██  ░██       ░██    ░██  ░██  ░██    ░██░██     ░██   ░███
░██░██    ░██   ░███    ░███████ ░██    ░██   ░████░███████ ░██      ░█████░██
                                                                           ░██
                                                                     ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo velo sdk microservice

🟦 typescript

🟥 x-bare-app x-mr-child

# @leyyo/nest-vs-leyyo-sdk-leyyo-inventory

The Leyyo inventory service of the Velo bike shop: it serves the contract its SDK package publishes, in four versions, and relays to another inventory.

```sh
npm run build -w @leyyo/nest-vs-leyyo-sdk-leyyo-inventory   # after the SDK package
npm start -w @leyyo/nest-vs-leyyo-sdk-leyyo-inventory       # dist/server.v1.main.js; PRJ_PORT, 7261 by default
```

| Entry points (`src/*.main.ts`)                       | What it is                                  |
| ---------------------------------------------------- | ------------------------------------------- |
| `server.v1`                                          | the inventory service as first written      |
| `server.added`, `server.renamed`, `server.new-error` | the inventory service after one change each |

| Folder (`src/`)    | Holds                                                                        |
| ------------------ | ---------------------------------------------------------------------------- |
| `server/{version}` | the `@Controller()` that extends `InventoryApi` of that version of the SDK   |
| `stock`            | the stock book: the rows, a slow article and one whose ledger cannot be read |
| `texts`            | the Turkish error texts and `CallerLanguage` for every call                  |
| `shop`             | the guard, the config and the setup of the HTTP server                       |

`SERVER_IS_BAGGAGE_TRUSTED=true` lets it take the language of a call from the service that calls it.

The suite of the topic, `../../suite`, runs it next to the other framework's application; the
results are in `../../README.md`.
