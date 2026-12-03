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

       ░██                                                              ░██
       ░██                                                              ░██
 ░████████ ░███████  ░███████  ░███████ ░████████  ░███████  ░███████░████████
░██    ░██░██    ░██░██    ░██░██░██████░██    ░██░██    ░██░██         ░██
░██    ░██░██    ░██░██        ░███████ ░██    ░██░█████████ ░███████   ░██
░██   ░███░██    ░██░██    ░██       ░██░██    ░██░██              ░██  ░██
 ░█████░██ ░███████  ░███████  ░███████ ░██    ░██ ░███████  ░███████    ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 openapi
🟩 asyncapi

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-api-docs-nest

API documents (two classes of one name): the NestJS application of the topic: NestJS 12 on Express, in the setup its documentation gives, with two `Address` classes (`src/billing/address.dto.ts`, `src/shipping/address.dto.ts`), a route and an `@EventPattern` handler for each, and its OpenAPI document of `@nestjs/swagger`; one entry point per variant.

```sh
npm run build -w @leyyo/nest-vs-leyyo-api-docs-nest
npm start -w @leyyo/nest-vs-leyyo-api-docs-nest   # dist/main.js; PORT, 7262 by default
node dist/named.main.js                           # in this folder: any other variant
```

No microservice is connected, so nothing calls the event handlers; the document is at
`/docs-json`.

| Entry point (`src/*.main.ts`) | What it is                                                                        |
| ----------------------------- | --------------------------------------------------------------------------------- |
| `main`                        | the two classes as written: one `Address` schema, the shipping one                |
| `reversed`                    | the same module with the shipping controller listed first: the billing shape wins |
| `named`                       | `@ApiSchema({ name })` on each class: `BillingAddress` and `ShippingAddress`      |

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
