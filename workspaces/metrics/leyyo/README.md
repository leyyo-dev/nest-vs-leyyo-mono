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

                           ░██           ░██
                           ░██
░█████████████  ░███████░████████░██░████░██ ░███████  ░███████
░██   ░██   ░██░██    ░██  ░██   ░███    ░██░██    ░██░██
░██   ░██   ░██░█████████  ░██   ░██     ░██░██        ░███████
░██   ░██   ░██░██         ░██   ░██     ░██░██    ░██       ░██
░██   ░██   ░██ ░███████    ░████░██     ░██ ░███████  ░███████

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
🟩 metrics
🟩 prometheus

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-metrics-leyyo

Prometheus metrics out of the box: the Leyyo application of the topic: Leyyo on the `node:http`
server, a Kafka listener (`@leyyo/broker-kafka`), a queue worker on BullMQ (`@leyyo/queue-bullmq`),
the bikes on PostgreSQL (`@leyyo/sql-postgres`) behind a Redis cache (`@leyyo/cache-redis`), a job
every two seconds (`@leyyo/scheduler-croner`), and `@leyyo/app-infra` for the metrics.
`src/shop.ts` states why the runs of that job may be kept in memory
(`schedulers.attachMemory('main', { memory: { reason } })`): since `@leyyo/scheduler` 2.0.62 a
scheduler without a store does not start outside development and test without it
(`leyyo.scheduler.memory-refused`), and with it every start writes the developer warning
`leyyo.scheduler.memory.exception`.

```sh
npm run build -w @leyyo/nest-vs-leyyo-metrics-leyyo
npm start -w @leyyo/nest-vs-leyyo-metrics-leyyo   # dist/main.js; PRJ_PORT, 7261 by default
node dist/bare.main.js                            # in this folder: the other entry point
```

It reads `SQL_POSTGRES_HOST`, `_PORT`, `_DATABASE`, `_USER` and `SQL_POSTGRES_PASSWORD=...`,
`BROKER_KAFKA_BROKERS`, `CACHE_REDIS_URL=...` with `CACHE_REDIS_PREFIX`, `QUEUE_BULLMQ_URL=...` with
`QUEUE_BULLMQ_KEY_PREFIX`, `SAMPLE_SCHEMA` (the schema of the table `bikes`, `nvl_metrics` by
default), `SHOP_TOPIC_DOMAIN` (the first part of the topic `{domain}.order-placed`) and
`INFRA_METRICS_TOKEN=...`, the bearer token of `/infra/metrics`.

| Entry point (`src/*.main.ts`) | Row                                                               |
| ----------------------------- | ----------------------------------------------------------------- |
| `main`                        | the shop with `import '@leyyo/app-infra'`: the only metrics code  |
| `bare.main`                   | the shop without it: nothing is measured, no route serves metrics |

Routes: `GET /bikes/:bikeId` (the cache, then the database), `POST /orders` (an event on Kafka and
a job on the queue), `GET /seen` (what the listener, the worker and the scheduler did), and with
`main` the routes of `@leyyo/app-infra`, `/infra/metrics` among them.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
