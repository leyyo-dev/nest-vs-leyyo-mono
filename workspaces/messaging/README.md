# Events on Kafka (A22, A23, A24, two partitions)

Events on Kafka (A22, A23, A24, two partitions): the same scenario on both sides, run by the suite in `suite/`. `leyyo/` and `nest/` are the two applications. The pitfalls named here (A22, A23, A24) are the ones of the root README, "What each answers".

Tested (2026-12-26, macOS, Apple M3 Max): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/common` 12.7.6, `@nestjs/core` 12.7.6, `@nestjs/microservices` 12.7.6, `@nestjs/platform-express` 12.7.6, `class-transformer` 0.5.1, `class-validator` 0.15.1, `kafkajs` 2.2.4; `@leyyo/broker` 2.0.105, `@leyyo/broker-kafka` 2.0.51, `@leyyo/common-http` 2.0.90, `@leyyo/core` 2.0.298, `@leyyo/security` 2.0.58, `@leyyo/server` 2.0.155, `@leyyo/server-node` 2.0.45.

## Run it

```sh
npm test -w @leyyo/nest-vs-leyyo-messaging
```

It needs the Kafka of the container catalog (`BROKER_KAFKA_BROKERS`); without it the suite is skipped.

## What each answers

| Pitfall                                                                          | NestJS answers                                                                                                                                               | Leyyo answers                                                                                                |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| A22 a Kafka event with `quantity: "many"`, hybrid app without `inheritAppConfig` | the handler gets it unchecked: the global `ValidationPipe` is not applied                                                                                    | `@Input` refuses it: to the dead letters with `dlq-attempts: 1`, `leyyo.core.ValidationError`, never retried |
| A23 a `Correlation-Id` on the request that publishes                             | the message carries no headers; the consumer's log line has no id                                                                                            | the consumer runs in the call: `asl.correlationId` and its log line carry the id                             |
| A24 a handler that always fails, a good message behind it on the partition       | kafkajs retries it 6 times in the consumer, then the consumer crashes (`KafkaJSNumberOfRetriesExceeded`); the good message is never handled; no dead letters | 4 tries (1 s, 2 s, 4 s), then `.dlq` with `dlq-attempts: 4`; the good message is handled                     |

## On the Scoreboard

| Id                        | Criterion                                                   | Ahead | Margin | Figure                                                                                     | Tests       |
| ------------------------- | ----------------------------------------------------------- | ----- | ------ | ------------------------------------------------------------------------------------------ | ----------- |
| messaging-validation      | a Kafka event with `quantity: "many"`, hybrid app (A22)     | leyyo | large  | refused to the dead letters vs handled unchecked                                           | samples-t15 |
| messaging-correlation     | a `Correlation-Id` on the publishing request (A23)          | leyyo | clear  | the consumer's log line has the id vs no headers, no id                                    | samples-t16 |
| messaging-failing-handler | a handler that always fails, a good message behind it (A24) | leyyo | large  | 4 tries, then `.dlq`, good message handled vs consumer crashes, good message never handled | samples-t17 |

## Tests

| Id          | What it asserts                                                                                                                                                                                                                                                               | File                     |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| samples-t15 | A22 an event with quantity "many": Nest\'s handler takes it, Leyyo sends it to the dead letters untried                                                                                                                                                                       | `test/messaging.test.ts` |
| samples-t16 | A23 a Correlation-Id on the request that publishes: Nest's consumer never sees it, Leyyo's logs under it                                                                                                                                                                      | `test/messaging.test.ts` |
| samples-t17 | A24 a handler that always fails: Nest retries it and the partition stays stuck, Leyyo retries 3 times, dead-letters it and goes on                                                                                                                                            | `test/messaging.test.ts` |
| nvl-t993    | two partitions, a handler that always fails on partition 0, good messages on partition 1: every row handles partition 1 in its order while partition 0 still retries; Leyyo then dead-letters the failing one and goes on, Nest never reaches the next message of partition 0 | `test/messaging.test.ts` |
