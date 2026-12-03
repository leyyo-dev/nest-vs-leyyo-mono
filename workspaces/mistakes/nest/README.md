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
🟩 mistakes

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-mistakes-nest

Everyday mistakes: the NestJS application of the topic: NestJS 12 on Express, in the setup its documentation gives, one entry point per mistake.

```sh
npm run build -w @leyyo/nest-vs-leyyo-mistakes-nest
npm start -w @leyyo/nest-vs-leyyo-mistakes-nest   # dist/baseline.main.js; PORT, 7262 by default
node dist/duplicate-route.main.js                 # in this folder: any other entry point
```

| Entry points (`src/*.main.ts`)                  | Mistake                                                                                   |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `baseline`                                      | none                                                                                      |
| `provider`, `provider-import`                   | 1: `StockService` in no `providers`; its module not imported                              |
| `conflict`, `two-methods`                       | 3: `@Param('id')` and `@Body('id')` on one parameter; `@Get` and `@Post` on a handler     |
| `dto-field`                                     | 4: a field of the input with no decorator                                                 |
| `duplicate-route`                               | 5: `GET /bikes/:id` declared twice                                                        |
| `env`, `env-joi`                                | 6: `SHOP_CURRENCY` and `SHOP_MAX_ITEMS`, checked with class-validator and with Joi        |
| `secret-log`, `secret-log-pino`                 | 7: a password in a log call, on the default logger and on nestjs-pino                     |
| `extra-field`                                   | 8: the handler returns the row with its cost, under the `ClassSerializerInterceptor`      |
| `circular`, `circular-serializer`               | 9: an answer that holds itself, plain and under the `ClassSerializerInterceptor`          |
| `second-copy`                                   | 10: a plugin with its own copy of `@nestjs/common`                                        |
| `many.naive`, `many.fixed-provider`, `many.joi` | five mistakes at once, the application after the second round of fixes, the same with Joi |

Mistake 2, `@Get` on the class, does not compile, so it is a project of its own that the build of
this workspace leaves alone: `src/assets/unbuilt/wrong-target/`. The suite runs `tsc` on it and
starts what `tsc` emitted all the same.

`secret-log-pino` lists its redaction paths only with `SHOP_LOG_REDACT=true`.

The build copies the installed `@nestjs/common` into `dist/second-copy/plugin/node_modules/`
(`../commands/second-copy.cjs`), so the plugin of mistake 10 loads a real second copy.

`provider`, `provider-import` and `many.naive` stop on purpose; `env`, `env-joi` and `many.joi`
stop without their keys.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
