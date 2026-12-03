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
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 metrics
🟩 prometheus

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-metrics

Prometheus metrics out of the box, NestJS next to Leyyo: which metric families fill with no
developer code, their names and labels, the series count, and what the developer writes for the
rest (nvl-33).

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each entry point from its build in a process of its own on a free port, send it the request mix
and scrape it over HTTP as Prometheus would.

```sh
export SQL_POSTGRES_HOST=127.0.0.1 SQL_POSTGRES_PORT=35432 SQL_POSTGRES_DATABASE=leyyo_test
export SQL_POSTGRES_USER=... SQL_POSTGRES_PASSWORD=...
export BROKER_KAFKA_BROKERS=localhost:39095 CACHE_REDIS_URL=... QUEUE_BULLMQ_URL=...
npm test -w @leyyo/nest-vs-leyyo-metrics
```

It needs the containers `ly-postgres`, `ly-kafka-test` and `ly-redis` of the leyyo catalog; without
one of their keys every test is skipped. Each test file creates a schema `nvl_metrics_{run}`, and
its applications get topics, cache keys and queue keys under `nvl-metrics-{run}-{application}`;
the file drops and deletes them at its end (`test/fixtures.ts`).

| File                     | Scenarios                                                                  |
| ------------------------ | -------------------------------------------------------------------------- |
| `test/leyyo.test.ts`     | nvl-t762 to nvl-t769                                                       |
| `test/nest.test.ts`      | nvl-t770 to nvl-t776                                                       |
| `test/exposition.ts`     | the parser of the text exposition format, the series and the naming checks |
| `test/fixtures.ts`       | the schema, the topics, the Redis keys, the request mix, the scrape        |
| `test/fake-collector.ts` | the collector on 127.0.0.1 that `@nestjs/observe` posts its batches to     |

The results, the messages and what was not measured are in `../README.md`.
