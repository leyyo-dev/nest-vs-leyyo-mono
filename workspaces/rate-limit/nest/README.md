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
🟩 rate-limit

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-rate-limit-nest

Rate limit: the NestJS application of the topic: the stock of the Velo web shop on HTTP, GraphQL, WebSocket and gRPC as a hybrid NestJS 12 application, limited to 5 calls in 10 seconds per caller by `@nestjs/throttler`.

```sh
npm run build -w @leyyo/nest-vs-leyyo-rate-limit-nest
npm start -w @leyyo/nest-vs-leyyo-rate-limit-nest   # dist/main.js; PORT 7262, GRPC_PORT 7264 by default
node dist/global.main.js                            # in this folder: any other variant
```

| Entry point (`src/*.main.ts`) | The limit                                                                                                      |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `main`                        | a guard per transport, as the throttler's documentation writes them (`src/per-transport/`); none for gRPC      |
| `global.main`                 | `ThrottlerGuard` as `APP_GUARD` alone (`src/global/`)                                                          |
| `grpc-guard.main`             | `@UseGuards(ThrottlerGuard)` on the gRPC controller, which the documentation does not name (`src/grpc-guard/`) |

| Transport | Where                                                                          |
| --------- | ------------------------------------------------------------------------------ |
| HTTP      | `GET /stock/:bikeId`                                                           |
| GraphQL   | `{ stock(bikeId: "…") { bikeId isInStock } }` at `/graphql`                    |
| WebSocket | `{ "event": "stock.read", "data": { "bikeId": "…" } }` at `/ws`                |
| gRPC      | `velo.shop.v1.StockService/ReadStock` on `GRPC_PORT` (`src/proto/stock.proto`) |

`TRUST_PROXY=loopback` sets the `trust proxy` option of Express, as the Proxies section of the
throttler's documentation tells for an application behind a proxy.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
