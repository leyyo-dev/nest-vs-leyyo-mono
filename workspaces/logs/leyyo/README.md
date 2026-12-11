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

░██                              ░██
░██                              ░██
░██ ░███████  ░████████ ░███████ ░██ ░███████ ░██    ░██░██    ░██ ░███████
░██░██    ░██░██    ░██░██░██████░██░██    ░██░██    ░██░██    ░██░██    ░██
░██░██    ░██░██    ░██ ░███████ ░██░█████████░██    ░██░██    ░██░██    ░██
░██░██    ░██░██   ░███       ░██░██░██       ░██   ░███░██   ░███░██    ░██
░██ ░███████  ░█████░██ ░███████ ░██ ░███████  ░█████░██ ░█████░██ ░███████
                    ░██                              ░██       ░██
              ░███████                         ░███████  ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 logs
🟩 ecs
🟩 elasticsearch

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-logs-leyyo

Log fields in Elasticsearch: the two Leyyo services of the topic, on the `node:http` server, with
`@leyyo/log-ecs` writing Elastic Common Schema lines and `@leyyo/app-otel` for the trace.

```sh
npm run build -w @leyyo/nest-vs-leyyo-logs-leyyo
npm start -w @leyyo/nest-vs-leyyo-logs-leyyo            # dist/orders.main.js; PRJ_PORT, 7261 by default
npm run start:stock -w @leyyo/nest-vs-leyyo-logs-leyyo  # dist/stock.main.js; give it another PRJ_PORT
npm run template -w @leyyo/nest-vs-leyyo-logs-leyyo     # prints the Elasticsearch component template
```

| Entry point (`src/*.main.ts`) | What it starts                                                                                                                                                                                                              |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `orders`                      | `POST /orders/:orderId/checkout` for a signed-in customer (`SECURITY_JWT_SECRET`), the call to the stock service (`StockRemote`, `STOCK_REMOTE_BASE_URL`) and the placed order on Kafka (`OrderProducer`, `BROKER_KAFKA_*`) |
| `stock`                       | `POST /stock/reservations`, the listener of the placed order (`OrderPlacedListener`, group `stock-service.shelf`) and the stock count every second (`StockCountScheduler`)                                                  |
| `template`                    | nothing: it loads what the services load and prints `ecs.buildTemplate()`                                                                                                                                                   |

`src/shop/log-setup.ts` is all the application writes for its log: `EcsSchemaProvider` with the
user of the call on `user.id`, and the JSON format. `CheckoutDto`, `ReserveDto` and
`OrderPlacedDto` mark `email` `@Pii()`. Nothing in the application is written for the correlation
id, the trace, the route or the fields of the Kafka and cron lines. The entry of the stock service
states why the runs of the stock count may be kept in memory
(`schedulers.attachMemory('main', { memory: { reason } })`): since `@leyyo/scheduler` 2.0.62 a
scheduler without a store does not start outside development and test without it
(`leyyo.scheduler.memory-refused`), and with it every start writes the developer warning
`leyyo.scheduler.memory.exception`.

The stock service answers 422 (`OutOfStockError`) for more than 5 bikes and looks up the shelf of
`bike-broken` over TCP (`SHELF_HOST`, `SHELF_PORT`; 127.0.0.1 and 7263 by default), which fails
as `ShelfUnavailableError`; the orders service wraps a failed call as `CheckoutFailedError`.
`SAMPLE_TOPIC_DOMAIN` names the domain of the Kafka topic. Each entry names its service with
`runtimeInfo.use`, since both live in one package.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
