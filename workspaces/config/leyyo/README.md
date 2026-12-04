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

                                 ░████░██
                                ░██
 ░███████  ░███████ ░████████░████████░██ ░████████
░██    ░██░██    ░██░██    ░██  ░██   ░██░██    ░██
░██       ░██    ░██░██    ░██  ░██   ░██░██    ░██
░██    ░██░██    ░██░██    ░██  ░██   ░██░██   ░███
 ░███████  ░███████ ░██    ░██  ░██   ░██ ░█████░██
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
🟩 config

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-config-leyyo

Config: the Leyyo application of the topic: Leyyo on the `node:http` server, the config of the shop as one `@Config` section.

```sh
npm run build -w @leyyo/nest-vs-leyyo-config-leyyo
SHOP_SUPPLIER_URL=https://supplier.velo.example/api SHOP_DB_PASSWORD='Foobar123!!' SHOP_SUPPLIER_KEY='Foobar123!!-key' node dist/config.main.js   # in this folder; SHOP_PORT, 7261 by default
```

| Entry point (`src/*.main.ts`) | What it has                                                                                                                                                                                       |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `config`                      | `ShopConfig` (`SHOP_*`): a port, a boolean, an integer with a default, a union, a URL, a duration, two `@Secret` fields; `/probe/*`                                                               |
| `early`                       | the same with a module that calls `config.get(ShopConfig)` while it loads; it stops at the import                                                                                                 |
| `several`                     | the same with two mistakes in its classes (`src/several`): a DTO field `number \| leyyo.core.Integer`, and a class with `@OnBootstrap()` and no `@Injectable()`; it stops at the start (nvl-t446) |
| `several.union`               | the same with the DTO field alone; it stops at the start                                                                                                                                          |

The routes of `/probe` exist for the scenarios only: `GET /probe/config` answers every plain value
as `<typeof>:<JSON>`, `GET /probe/env` the `SHOP_*` keys of `process.env`, `POST /probe/dump` logs
the section. `src/assets/typo/section` holds a read of a misspelled field; it does not compile and
the suite compiles it on its own.

`mailKey` has no `@Secret()` on purpose: it is the step a developer can forget (nvl-t458).

The only secret value is `Foobar123!!`, a test value.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
