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

░██                                                              ░██
░██                                                              ░██
░██ ░███████  ░████████ ░███████ ░████████  ░███████  ░███████░████████
░██░██    ░██░██    ░██░██░██████░██    ░██░██    ░██░██         ░██
░██░██    ░██░██    ░██ ░███████ ░██    ░██░█████████ ░███████   ░██
░██░██    ░██░██   ░███       ░██░██    ░██░██              ░██  ░██
░██ ░███████  ░█████░██ ░███████ ░██    ░██ ░███████  ░███████    ░████
                    ░██
              ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 logs
🟩 ecs
🟩 elasticsearch

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-logs-nest

Log fields in Elasticsearch: the two NestJS services of the topic, on Express, one entry point
per service and logger, started with the auto-instrumentations of OpenTelemetry.

```sh
npm run build -w @leyyo/nest-vs-leyyo-logs-nest
npm start -w @leyyo/nest-vs-leyyo-logs-nest            # dist/orders.main.js; PORT, 7262 by default
npm run start:stock -w @leyyo/nest-vs-leyyo-logs-nest  # dist/stock.main.js; give it another PORT
```

| Entry point (`src/*.main.ts`) | What it has                                                                                                                                                                                                       |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `orders`, `stock`             | `ConsoleLogger({ json: true })`, the JSON output of the "Logger" page of the docs                                                                                                                                 |
| `orders.pino`, `stock.pino`   | nestjs-pino with `ecsFormat` of `@elastic/ecs-pino-format`, `genReqId` (the caller's `Correlation-Id`), `customProps` for the user and three `redact` paths (`src/pino/pino-params.ts`); `LoggerErrorInterceptor` |

The orders service has `POST /orders/:orderId/checkout` behind a guard on `@nestjs/jwt`
(`JWT_SECRET`), calls the stock service with `@nestjs/axios` (`STOCK_REMOTE_BASE_URL`) and emits
the placed order with `ClientKafka` (`BROKER_KAFKA_BROKERS`). The stock service is a hybrid
application: `POST /stock/reservations`, an `@EventPattern` handler on the Kafka microservice
(`SAMPLE_GROUP_ID`) and a job of `@nestjs/schedule` every second. It answers 422 for more than 5
bikes and looks up the shelf of `bike-broken` over TCP (`SHELF_HOST`, `SHELF_PORT`), which fails
as `ShelfUnavailableError` with its cause; the orders service wraps a failed call as
`CheckoutFailedError`.

The id of the call is passed on by hand: the controller reads `Correlation-Id`, the service sends
it as a header to the stock service and as a header of the Kafka message, and each log call names
it. NestJS does not create the topic it listens on; create `{SAMPLE_TOPIC_DOMAIN}.order-placed`
before the stock service starts.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
