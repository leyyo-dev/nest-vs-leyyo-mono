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

   ░██                        ░██
   ░██                        ░██
░████████░███████░██    ░██░████████░███████
   ░██  ░██    ░██░██  ░██    ░██  ░██
   ░██  ░█████████ ░█████     ░██   ░███████
   ░██  ░██       ░██  ░██    ░██         ░██
    ░████░███████░██    ░██    ░████░███████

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
🟩 texts
🟩 i18n

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-texts-leyyo

Texts in the caller's language: the Leyyo application of the topic: Leyyo on the `node:http`
server, the texts of `src/assets/i18n/{en,tr}.json` read by `@leyyo/common-i18n`, the language
of each call from `Accept-Language` by `@leyyo/caller-language`.

```sh
npm run build -w @leyyo/nest-vs-leyyo-texts-leyyo
npm start -w @leyyo/nest-vs-leyyo-texts-leyyo   # dist/main.js; PRJ_PORT, 7261 by default
```

| Entry point (`src/*.main.ts`) | What it has                                                                                    |
| ----------------------------- | ---------------------------------------------------------------------------------------------- |
| `main`                        | the shop as the READMEs of `@leyyo/common-i18n` and `@leyyo/caller-language` set it up         |
| `locale`                      | the same with `@leyyo/i18n-locale`: `locales.configure({ allowed: ['en', 'tr'] })`, `attach()` |

| Route                     | What it answers                                                                |
| ------------------------- | ------------------------------------------------------------------------------ |
| `POST /orders`            | the order, `OutOfStockError({ sku, available })` or the validation of its body |
| `POST /orders/returns`    | `ReturnWindowClosedError`, which has an English text only                      |
| `POST /orders/coupons`    | `CouponExpiredError`, whose texts have a placeholder nobody fills              |
| `POST /orders/gift-cards` | `GiftCardEmptyError`, which has a text in no file                              |
| `GET /stock/:sku/note`    | texts written two services below the controller: a plural, a price, a date     |

The suite of the topic, `../suite`, runs it next to the other framework's applications; the
results are in `../README.md`.
