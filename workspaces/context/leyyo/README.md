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
🟩 context
🟩 correlation

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-context-leyyo

The context of a call across two services: the Leyyo orders service (A) and stock service (B) of
the topic, two entry points of one package.

```sh
npm run build -w @leyyo/nest-vs-leyyo-context-leyyo
node dist/stock.main.js    # service B: PRJ_PORT (HTTP), PRJ_GRPC_PORT (gRPC)
node dist/orders.main.js   # service A: PRJ_PORT; STOCK_REMOTE_BASE_URL, STOCK_REMOTE_GRPC_TARGET
```

| Entry point (`src/*.main.ts`) | What it serves                                                                                                                                                                             |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `orders`                      | `POST /orders` for a signed-in customer (`@Authenticate()`, a JWT), the WebSocket message `orders.track` at `/ws`, the GraphQL query `order(sku)` at `/graphql`, and `GET /trail`          |
| `stock`                       | `POST /stock/reservations` (the contract `StockHttpApi`), `velo.shop.v1.StockService/ReadStock` over gRPC (the contract `StockApi`), the event `stock-reserved` on Kafka, and `GET /trail` |

`OrdersController` hands an order to `OrderService`, which never sees a request: it calls the
stock service over HTTP (`StockRemote`, a `@Remote` of the contract) and over gRPC (the client of
`ClientsSetup`), adds the job `orders.pack-order` to the queue (`@leyyo/queue-pgboss`) and
triggers `RestockScheduler` three ways: `scheduler.trigger`, the same with `{ correlationId }`, and
`scheduler.commands.trigger`.
The entry of the orders service states why the runs of that job may be kept in memory
(`schedulers.attachMemory('main', { memory: { reason } })`): since `@leyyo/scheduler` 2.0.62 a
scheduler without a store does not start outside development and test without it
(`leyyo.scheduler.memory-refused`), and with it every start writes the developer warning
`leyyo.scheduler.memory.exception`.
The stock service publishes `stock-reserved`, which `StockReservedListener` of the orders service
hears.

Every hop calls `Trail.note(hop)`, which writes a log line and keeps `asl.correlationId`,
`caller.userId` and `callLanguage.value` of the call it runs in. Apart from that line of
`src/shop/trail.ts` and the one trigger that is handed `asl.correlationId`, nothing in the
application names a correlation id: nothing checks, makes or sends one. The language of a call comes from `Accept-Language` through `@leyyo/caller-language`
(`LanguageSetup`), the caller from the `jwt` scheme of `@leyyo/security-jwt`.

It reads `SECURITY_JWT_SECRET`, `BROKER_KAFKA_BROKERS`, `SQL_POSTGRES_*` (or `QUEUE_PGBOSS_*`),
`QUEUE_PGBOSS_SCHEMA`, `SAMPLE_TOPIC_DOMAIN` (the domain of the topic) and `STOCK_REMOTE_*`.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
