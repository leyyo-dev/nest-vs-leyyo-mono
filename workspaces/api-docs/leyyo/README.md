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

░██                                                             ░██
░██
░██ ░███████ ░██    ░██░██    ░██ ░███████   ░██████  ░████████ ░██
░██░██    ░██░██    ░██░██    ░██░██    ░██░██████░██ ░██    ░██░██
░██░█████████░██    ░██░██    ░██░██    ░██  ░███████ ░██    ░██░██
░██░██       ░██   ░███░██   ░███░██    ░██ ░██   ░██ ░███   ░██░██
░██ ░███████  ░█████░██ ░█████░██ ░███████   ░█████░██░██░█████ ░██
                    ░██       ░██                     ░██
              ░███████  ░███████                      ░██

       ░██
       ░██
 ░████████ ░███████  ░███████  ░███████
░██    ░██░██    ░██░██    ░██░██
░██    ░██░██    ░██░██        ░███████
░██   ░███░██    ░██░██    ░██       ░██
 ░█████░██ ░███████  ░███████  ░███████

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
🟩 openapi
🟩 asyncapi

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-api-docs-leyyo

API documents (two classes of one name): the Leyyo application of the topic: Leyyo on the `node:http` server with two `Address` classes (`src/billing/address.ts`, `src/shipping/address.ts`), a route and an event for each, and its OpenAPI and AsyncAPI documents; one entry point per variant.

```sh
npm run build -w @leyyo/nest-vs-leyyo-api-docs-leyyo
npm start -w @leyyo/nest-vs-leyyo-api-docs-leyyo   # dist/main.js; PRJ_PORT, 7261 by default
node dist/unnamed.main.js                          # in this folder: any other variant
```

It reads `BROKER_KAFKA_BROKERS` for its producers and dials the broker only on a first publish;
the documents are served with `API_DOC_IS_SERVED=true` at `/infra/openapi.json` and
`/infra/asyncapi.json`.

| Entry point (`src/*.main.ts`) | What it is                                                                                |
| ----------------------------- | ----------------------------------------------------------------------------------------- |
| `main`                        | each `Address` with the FQN of its folder: `velo.shop.billing.Address`, `...shipping...`  |
| `unnamed`                     | the two classes with no `@Fqn`: the documents are refused when they are asked for         |
| `same-fqn`                    | `@Fqn(FQN)` on both, `velo.shop.Address` twice: the process ends while loading the second |

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
