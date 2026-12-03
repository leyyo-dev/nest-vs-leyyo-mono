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

🟩 leyyo velo nestjs sdk

🟦 typescript

🟥 x-nj-component x-mr-child

# @leyyo/nest-vs-leyyo-sdk-nest-inventory-sdk

The SDK of the NestJS inventory service of the Velo bike shop: a shared library with its DTOs, exceptions and a hand-written HttpService client, and the SDK nestia generates.

```sh
npm run build -w @leyyo/nest-vs-leyyo-sdk-nest-inventory-sdk
```

| Entry of `exports`                    | What it is                                                                                          |
| ------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `.`                                   | the shared library as first published (`src/v1`); a condition `sdk-{version}` names another version |
| `./added`, `./renamed`, `./new-error` | the library after one change each, as the inventory service of that version imports it              |
| `./nestia`                            | the SDK nestia generated (`dist/nestia/sdk/{version}`), CommonJS; the same conditions               |

| Folder                                      | Holds                                                                                                                         |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `src/v1`                                    | `InventoryClient` on `HttpService`, `InventoryClientModule.register(...)`, `ReserveDto`, the answer types, the two exceptions |
| `src/added`, `src/renamed`, `src/new-error` | what a version changed; the rest comes from `v1`                                                                              |
| `commands`                                  | `pack-nestia.cjs`: copies the build of the generated SDK out of `../inventory/dist/nestia`                                    |

`npm run x:nestia` packs the nestia SDK; the build of `../inventory` runs it after it generated
and compiled the SDK, so the order is this package, the inventory, the orders.

It is installed as a workspace dependency, never published. The suite of the topic, `../../suite`,
runs it; the results are in `../../README.md`.
