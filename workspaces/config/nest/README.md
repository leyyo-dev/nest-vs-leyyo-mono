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
░████████  ░███████  ░███████░████████
░██    ░██░██    ░██░██         ░██
░██    ░██░█████████ ░███████   ░██
░██    ░██░██              ░██  ░██
░██    ░██ ░███████  ░███████    ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 config

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-config-nest

Config: the NestJS application of the topic: NestJS 12 on Express with `@nestjs/config`, one entry point per row.

```sh
npm run build -w @leyyo/nest-vs-leyyo-config-nest
SHOP_SUPPLIER_URL=https://supplier.velo.example/api SHOP_DB_PASSWORD='Foobar123!!' SHOP_SUPPLIER_KEY='Foobar123!!-key' node dist/joi.main.js   # in this folder; SHOP_PORT, 7262 by default
```

| Entry point (`src/*.main.ts`) | What it has                                                                                                                      |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `plain`                       | `ConfigModule.forRoot({ load })` and nothing that checks the environment, the first form of the "Configuration" page             |
| `joi`                         | the same with a Joi `validationSchema`, as "Schema validation" of the page                                                       |
| `validate`                    | the same with the `validate` function and class-validator, as "Custom validate function" of the page                             |
| `zod`                         | the same with a zod schema in `validate`: the community row                                                                      |
| `early`                       | the Joi form with a module that reads `process.env` while it loads, before `ConfigModule` has read the `.env` file of its folder |

Every row has the namespace `shop` (`registerAs`, `shop/shop.config.ts`) and the same
`ProbeController`, which reads through `ConfigService.get<T>()` and through the injected namespace.
The routes of `/probe` exist for the scenarios only: `GET /probe/config` answers every value as
`<typeof>:<JSON>`, `GET /probe/typo` and `/probe/typo-throw` read a misspelled key,
`GET /probe/env` answers the `SHOP_*` keys of `process.env`, `POST /probe/dump` logs the namespace.
`src/assets/typo/*` holds two reads of a misspelled key that do not compile; the suite compiles
them on their own.

`SHOP_MAIL_KEY` is read by the namespace and is in no schema on purpose: it is the step a
developer can forget (nvl-t457).

The only secret value is `Foobar123!!`, a test value.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
