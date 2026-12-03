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
 ░███████  ░███████ ░████████░████████░███████░██    ░██░████████
░██    ░██░██    ░██░██    ░██  ░██  ░██    ░██░██  ░██    ░██
░██       ░██    ░██░██    ░██  ░██  ░█████████ ░█████     ░██
░██    ░██░██    ░██░██    ░██  ░██  ░██       ░██  ░██    ░██
 ░███████  ░███████ ░██    ░██   ░████░███████░██    ░██    ░████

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
🟩 context
🟩 correlation

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-context-nest

The context of a call across two services: the NestJS orders service (A) and stock service (B) of
the topic on Express, two entry points per row.

```sh
npm run build -w @leyyo/nest-vs-leyyo-context-nest
node dist/hand-stock.main.js    # service B: PORT (HTTP), GRPC_PORT (gRPC)
node dist/hand-orders.main.js   # service A: PORT; STOCK_URL, STOCK_GRPC_URL
```

| Entry points (`src/*.main.ts`)  | Row                                                                                                                                                                                                                                       |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hand-orders`, `hand-stock`     | as documented: `CorrelationMiddleware` reads or makes the id, every handler hands `contextOf(request)` down, and the services write it into each call, event, job and timer (`src/hand/`)                                                 |
| `scoped-orders`, `scoped-stock` | `Scope.REQUEST`: the same middleware, and `RequestContext` with `@Inject(REQUEST)`; only the service of the handler, the HTTP call and the Kafka event (`src/scoped/`)                                                                    |
| `cls-orders`, `cls-stock`       | nestjs-cls: its middleware for HTTP and GraphQL, `ClsInterceptor` on the Kafka handler, the gRPC controller and the WebSocket gateway, `@UseCls()` on the job of the queue; `OutgoingContext` writes what leaves the service (`src/cls/`) |

The orders service is a hybrid application: HTTP, GraphQL (Apollo) and WebSocket (the `ws`
adapter) on `PORT`, and a Kafka microservice for the event of the stock service. It calls the
stock service with `@nestjs/axios` and a gRPC client, adds the job `orders.pack-order` to
`@nestjs/outbox` on PostgreSQL (the queue `workspaces/signup-email` chose) and plans the restock
as a dynamic timeout of `@nestjs/schedule`. The stock service is HTTP plus a gRPC microservice
(`src/proto/stock.proto`) and publishes `stock-reserved` with a Kafka client.

`src/shop/` is what the rows share. `TrailLog.add(hop, context)` writes a log line with the id in
its message and keeps the context it was given; `GET /trail` answers it, `GET /constructions` how
often each class of the `scoped` row was constructed.

It reads `JWT_SECRET`, `BROKER_KAFKA_BROKERS`, `KAFKA_GROUP_ID`, `SQL_POSTGRES_*`, `OUTBOX_SCHEMA`,
`SAMPLE_TOPIC_DOMAIN` (the domain of the topic), `STOCK_URL` and `STOCK_GRPC_URL`.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
