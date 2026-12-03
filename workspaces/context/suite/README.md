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
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 context
🟩 correlation

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-context

The context of a call, NestJS next to Leyyo: the scenarios of the topic.

```sh
npm test -w @leyyo/nest-vs-leyyo-context
```

It needs `ly-kafka-test` (`BROKER_KAFKA_BROKERS`) and `ly-postgres` (`SQL_POSTGRES_HOST`,
`SQL_POSTGRES_PORT`, `SQL_POSTGRES_DATABASE`, `SQL_POSTGRES_USER`, `SQL_POSTGRES_PASSWORD=...`);
without them the suite is skipped.

| File                   | What                                                                                                     | Scenarios            |
| ---------------------- | -------------------------------------------------------------------------------------------------------- | -------------------- |
| `test/context.test.ts` | the id, the caller and the language at every hop of the four rows, the ids a caller sends, the instances | nvl-t722 to nvl-t759 |

`test/rows.ts` starts the two services of a row from `dist/` with `NODE_ENV=production`, the
stock service first, signs a token for the customer with a key made for the run, sends a call and
waits until the trail of the orders service has the hops the call reaches. `beforeAll` of the
test file runs the calls of every row once (an order, a WebSocket message, a GraphQL query, an
order of a bike the stock does not know, then an order without an id, with a malformed and with a
2000-character one), a second Leyyo pair with the two settings that let the language through and
a third with `LOG_LEVEL=debug`, which gets the malformed and the 2000-character id; the tests read
what came back.

What the suite makes on the shared servers starts with `nvl-context` or `nvl_context`: the Kafka
topics `nvl-context-{run}-{row}.stock-reserved` (Leyyo adds its `.dlq`), the consumer groups of
the NestJS rows `nvl-context-{run}-{row}-server` and the PostgreSQL schemas
`nvl_context_{run}_{row}` of the two queues. `afterAll` deletes them, and the group of the Leyyo
listener, `nest-vs-leyyo-context-leyyo.orders`, whose name the application does not choose.

The results, the lines and what was not measured are in `../README.md`.
