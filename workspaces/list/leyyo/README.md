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

░██                                               ░██░██            ░██
░██                                               ░██               ░██
░██ ░███████ ░██    ░██░██    ░██ ░███████        ░██░██ ░███████░████████
░██░██    ░██░██    ░██░██    ░██░██    ░██░██████░██░██░██         ░██
░██░█████████░██    ░██░██    ░██░██    ░██       ░██░██ ░███████   ░██
░██░██       ░██   ░███░██   ░███░██    ░██       ░██░██       ░██  ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████        ░██░██ ░███████    ░████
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
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 list

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-list-leyyo

A list endpoint with paging, filters and sort: the Leyyo application of the topic, on the
`node:http` server. The 25 customers of the shop are kept in memory.

```sh
npm run build -w @leyyo/nest-vs-leyyo-list-leyyo
npm start -w @leyyo/nest-vs-leyyo-list-leyyo   # dist/main.js; PRJ_PORT, API_DOC_IS_SERVED=true
```

| File (`src/`)                      | What                                                                           |
| ---------------------------------- | ------------------------------------------------------------------------------ |
| `customers/customer.api.ts`        | the contract: `GET /customers` (`PageQuery`), `POST /customers/filter`         |
| `customers/customer.controller.ts` | serves it with `httpListFilter` of `@leyyo/common-http` and the allowed fields |
| `customers/customer.dto.ts`        | the answer; `passwordHash` and `internalNote` are not in it                    |
| `shop/customer-store.ts`           | the 25 customers, the same file on the NestJS side                             |
| `shop/api-doc-setup.service.ts`    | attaches the OpenAPI document (`/infra/openapi.json`)                          |

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
