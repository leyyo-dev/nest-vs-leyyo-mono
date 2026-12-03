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
🟩 metrics
🟩 prometheus

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-metrics-nest

Prometheus metrics out of the box: the NestJS application of the topic: NestJS 12 on Express, each
part as its chapter of the documentation sets it up: a hybrid application with a Kafka
microservice, a BullMQ processor (`@nestjs/bullmq`), the bikes on TypeORM behind the Redis store of
`@nestjs/cache-manager`, and a cron job (`@nestjs/schedule`).

```sh
npm run build -w @leyyo/nest-vs-leyyo-metrics-nest
npm start -w @leyyo/nest-vs-leyyo-metrics-nest   # dist/main.js; PORT, 7262 by default
node dist/written.main.js                        # in this folder: another entry point
```

It reads the keys of the Leyyo application: `SQL_POSTGRES_HOST`, `_PORT`, `_DATABASE`, `_USER` and
`SQL_POSTGRES_PASSWORD=...`, `BROKER_KAFKA_BROKERS`, `CACHE_REDIS_URL=...` with
`CACHE_REDIS_PREFIX`, `QUEUE_BULLMQ_URL=...` with `QUEUE_BULLMQ_KEY_PREFIX`, `SAMPLE_SCHEMA` and
`SHOP_TOPIC_DOMAIN`; `written.main` also `METRICS_TOKEN=...`, and `observe.main`
`OBSERVE_ENDPOINT`, the collector the agent posts to.

| Entry point (`src/*.main.ts`) | Row                                                                                                    |
| ----------------------------- | ------------------------------------------------------------------------------------------------------ |
| `main`                        | as documented: no metrics                                                                              |
| `prom.main`                   | `PrometheusModule.register()` of `@willsoto/nestjs-prometheus` (community)                             |
| `written.main`                | the module plus `src/written/`: four metrics, an interceptor, a token guard on the module's controller |
| `observe.main`                | `@nestjs/observe`, wired as its quick start (`src/observe/observe.ts`)                                 |

`observe.main` sets no key pair of NestJS Observe. Run it only with `OBSERVE_ENDPOINT` pointing at
a collector of your own, as the suite does: with the key pair of an account in the environment
the agent sends its batches to the hosted service.

Routes: `GET /bikes/:bikeId`, `POST /orders`, `GET /seen`, and `GET /metrics` on `prom.main` and
`written.main`.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
