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

                 ░██░██
                 ░██░██
 ░███████  ░████████░██    ░██
░██       ░██    ░██░██   ░██
 ░███████ ░██    ░██░███████
       ░██░██   ░███░██   ░██
 ░███████  ░█████░██░██    ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo velo sdk contract

🟦 typescript

🟥 x-be-component x-mr-child

# @leyyo/nest-vs-leyyo-sdk-leyyo-inventory-sdk

The SDK of the Leyyo inventory service of the Velo bike shop: its @HttpApi contract, DTOs and error classes, as another service installs it.

```sh
npm run build -w @leyyo/nest-vs-leyyo-sdk-leyyo-inventory-sdk
```

| Entry of `exports`                    | What it is                                                                               |
| ------------------------------------- | ---------------------------------------------------------------------------------------- |
| `.`                                   | the SDK as first published (`src/v1`); a condition `sdk-{version}` names another version |
| `./added`, `./renamed`, `./new-error` | the SDK after one change each, as the inventory service of that version imports it       |

| Folder (`src/`) | Holds                                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------- |
| `v1`            | `InventoryApi` (`@HttpApi`), its four DTOs, each with the interface a caller writes, and its two errors |
| `added`         | the stock answer with `warehouse`                                                                       |
| `renamed`       | the stock answer with `inStock` in place of `available`                                                 |
| `new-error`     | `SkuRetiredError` (410) on reservations                                                                 |

A version keeps only what it changed and takes the rest from `v1`. A service imports one version
only: two versions in one process would register the FQN `velo.inventory.Stock` twice.

It is installed as a workspace dependency, never published. The suite of the topic, `../../suite`,
runs it; the results are in `../../README.md`.
