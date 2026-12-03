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

                  ░██
                  ░██
░██░████░██    ░██░██ ░███████  ░███████
░███    ░██    ░██░██░██    ░██░██
░██     ░██    ░██░██░█████████ ░███████
░██     ░██   ░███░██░██              ░██
░██      ░█████░██░██ ░███████  ░███████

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
🟩 rules
🟩 crud

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-rules-leyyo

Rules (parametric bases): the Leyyo application of the topic: Leyyo on the `node:http` server, three entities on one rule (`src/crud/crud.rule.ts`), one entry point per variant.

```sh
npm run build -w @leyyo/nest-vs-leyyo-rules-leyyo
npm start -w @leyyo/nest-vs-leyyo-rules-leyyo   # dist/main.js; PRJ_PORT, 7261 by default
node dist/kept.main.js                          # in this folder: any other variant
```

| Entry point (`src/*.main.ts`) | What it is                                                                                    |
| ----------------------------- | --------------------------------------------------------------------------------------------- |
| `main`                        | bikes, customers and rentals on `Crud({ ... })`                                               |
| `kept`                        | rentals without their delete route (`@IgnoreRules()`), customers with `create` overridden     |
| `stacked`                     | bikes on `rules(Crud({ ... }), Counted({ ... }))`                                             |
| `patch-keys`                  | what a handler gets for a partial `PATCH` body, typed by a DTO class and by a type expression |
| `openapi`                     | `main` with its OpenAPI document (`API_DOC_IS_SERVED=true`, `/infra/openapi.json`)            |

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
