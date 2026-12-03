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

░██
░██
░██ ░███████  ░████████ ░███████
░██░██    ░██░██    ░██░██
░██░██    ░██░██    ░██ ░███████
░██░██    ░██░██   ░███       ░██
░██ ░███████  ░█████░██ ░███████
                    ░██
              ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 logs
🟩 elasticsearch
🟩 kibana

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-logs

Log fields in Elasticsearch and Kibana, NestJS next to Leyyo: the scenarios of the topic.

```sh
npm test -w @leyyo/nest-vs-leyyo-logs
LOGS_KEEP=true npm test -w @leyyo/nest-vs-leyyo-logs   # leaves the indices and the data views
```

It needs `ly-elasticsearch` (`SEARCH_ELASTIC_NODES`), `ly-kibana` (`KIBANA_URL`) and
`ly-kafka-test` (`BROKER_KAFKA_BROKERS`).

| File                       | What                                                                                                   | Scenarios            |
| -------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------- |
| `test/fields.test.ts`      | the lines of both services of each row in an index of its own: the fields, the filters, the data views | nvl-t782 to nvl-t799 |
| `test/traceparent.test.ts` | the headers the orders service of each row sends to the stock service                                  | nvl-t800             |

`test/runs.ts` starts the two services of a row from `dist/` with `NODE_ENV=production` and the
options of their start scripts, signs a token for the customer, sends the three checkouts and
waits for the Kafka handler and two runs of the cron job. `test/elastic.ts` is the shipper (one
bulk request, the lines as they are, in the place of Filebeat) and the calls to Elasticsearch and
Kibana.

What `test/fields.test.ts` makes on the shared servers starts with `nvl-logs`: the indices and
index templates `nvl-logs-{row}-fields`, the component template `nvl-logs-leyyo-fields@leyyo`,
the data views `nvl-logs-leyyo`, `nvl-logs-nest-json`, `nvl-logs-nest-pino`, the Kafka topics and
the consumer groups of the NestJS rows `nvl-logs-{run}-…`. It deletes them in `afterAll`, and the
consumer group of the Leyyo listener, `stock-service.shelf`, whose name the application does not
choose. With `LOGS_KEEP=true` the indices and the data views stay.

The results, the lines and what was not measured are in `../README.md`.
