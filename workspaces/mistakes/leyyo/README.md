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

               ░██            ░██            ░██
                              ░██            ░██
░█████████████ ░██ ░███████░████████░██████  ░██    ░██░███████  ░███████
░██   ░██   ░██░██░██         ░██        ░██ ░██   ░██░██    ░██░██
░██   ░██   ░██░██ ░███████   ░██   ░███████ ░███████ ░█████████ ░███████
░██   ░██   ░██░██       ░██  ░██  ░██   ░██ ░██   ░██░██              ░██
░██   ░██   ░██░██ ░███████    ░████░█████░██░██    ░██░███████  ░███████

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
🟩 mistakes

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-mistakes-leyyo

Everyday mistakes: the Leyyo application of the topic: Leyyo on the `node:http` server, one entry point per mistake.

```sh
npm run build -w @leyyo/nest-vs-leyyo-mistakes-leyyo
npm start -w @leyyo/nest-vs-leyyo-mistakes-leyyo   # dist/baseline.main.js; PORT, 8040 by default
node dist/duplicate-route.main.js                  # in this folder: any other entry point
```

| Entry points (`src/*.main.ts`)                    | Mistake                                                                  |
| ------------------------------------------------- | ------------------------------------------------------------------------ |
| `baseline`                                        | none                                                                     |
| `provider`                                        | 1: `StockService` without `@Injectable()`                                |
| `wrong-target`                                    | 2: `@Get` on the class                                                   |
| `conflict`, `two-methods`                         | 3: `@Path()` and `@Body()` on one field; `@Get` and `@Post` on a handler |
| `dto-field`                                       | 4: a field of the input with no decorator                                |
| `duplicate-route`                                 | 5: `GET /bikes/:id` declared twice                                       |
| `env`                                             | 6: `SHOP_CURRENCY` and `SHOP_MAX_ITEMS` of `ShopConfig`                  |
| `secret-log`                                      | 7: a password in a log call, as a field and inside the text              |
| `extra-field`                                     | 8: the handler returns the row with its cost                             |
| `circular`, `circular-raw`                        | 9: an answer that holds itself, with `@Output` and with `@RawOutput()`   |
| `second-copy`                                     | 10: a plugin with its own copy of `@leyyo/core`                          |
| `many.naive`, `many.fixed-conflict`, `many.fixed` | five mistakes at once, and the application after each round of fixes     |

`src/assets/unbuilt/field-type/` is a project of its own that the build of this workspace leaves
alone: its `@Field()` has no type, which `leyyo-build manifest` refuses. The suite builds it with
`tsc` and runs `leyyo-build manifest` on it.

The build copies the installed `@leyyo/core` into `dist/second-copy/plugin/node_modules/`
(`../commands/second-copy.cjs`), so the plugin of mistake 10 loads a real second copy.

`provider`, `wrong-target`, `conflict`, `second-copy`, `many.naive` and `many.fixed-conflict` stop
on purpose; `env` stops without its two keys.

The build runs `leyyo gen` first, so `src/assets/leyyo/types.json` is committed and copied to
`dist/assets/leyyo/`. The variant folders share one `Review` interface (`src/shop/review.ts`):
declared in each of them, it was the shape `velo.shop.Review` four times, and `leyyo gen` refused
the package with `leyyo.cli.gen.open`.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
