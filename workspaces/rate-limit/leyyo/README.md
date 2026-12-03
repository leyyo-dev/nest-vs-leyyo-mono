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

                  ░██                   ░██░██               ░██   ░██
                  ░██                   ░██                        ░██
░██░████░██████░████████░███████        ░██░██░█████████████ ░██░████████
░███         ░██  ░██  ░██    ░██░██████░██░██░██   ░██   ░██░██   ░██
░██     ░███████  ░██  ░█████████       ░██░██░██   ░██   ░██░██   ░██
░██    ░██   ░██  ░██  ░██              ░██░██░██   ░██   ░██░██   ░██
░██     ░█████░██  ░████░███████        ░██░██░██   ░██   ░██░██    ░████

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
🟩 rate-limit

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-rate-limit-leyyo

Rate limit: the Leyyo application of the topic: the stock of the Velo web shop on HTTP, GraphQL, WebSocket and gRPC, limited to 5 calls in 10 seconds per caller by `@leyyo/caller-limit`.

```sh
npm run build -w @leyyo/nest-vs-leyyo-rate-limit-leyyo
npm start -w @leyyo/nest-vs-leyyo-rate-limit-leyyo   # dist/main.js; PRJ_PORT 7261, PRJ_GRPC_PORT 7263 by default
node dist/routes.main.js                             # in this folder: the other variant
```

| Entry point (`src/*.main.ts`) | The limit                                                                                     |
| ----------------------------- | --------------------------------------------------------------------------------------------- |
| `main`                        | `pipeline.use(registry.get(RateLimit))`: one limit for every call (`src/every-call/`)         |
| `routes.main`                 | `@RateLimit({ points: 5, windowMs: 10_000 })` on each of the four handlers (`src/per-route/`) |

| Transport | Where                                                                     |
| --------- | ------------------------------------------------------------------------- |
| HTTP      | `GET /stock/:bikeId`                                                      |
| GraphQL   | `{ stock(bikeId: "…") { bikeId isInStock } }` at `/graphql`               |
| WebSocket | `{ "type": "stock.read", "id": "1", "data": { "bikeId": "…" } }` at `/ws` |
| gRPC      | `velo.shop.v1.StockService/ReadStock` on `PRJ_GRPC_PORT`                  |

The gRPC contract is code first (`src/shop/stock.api.ts`); `proto/velo/shop/v1/stock_service.proto`
and `src/gen/stock-service.numbers.ts` were written once from it by `grpcContract.files(StockApi)`
of `@leyyo/grpc`. `CALLER_IP_TRUSTED_PROXIES=loopback` makes it count by `X-Forwarded-For` behind
a proxy on the same machine.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
