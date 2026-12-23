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

░█████████████  ░███████  ░███████░███████  ░██████  ░████████░██░████████  ░████████
░██   ░██   ░██░██    ░██░██     ░██             ░██░██    ░██░██░██    ░██░██    ░██
░██   ░██   ░██░█████████ ░███████░███████  ░███████░██    ░██░██░██    ░██░██    ░██
░██   ░██   ░██░██              ░██     ░██░██   ░██░██   ░███░██░██    ░██░██   ░███
░██   ░██   ░██ ░███████  ░███████░███████  ░█████░██░█████░██░██░██    ░██ ░█████░██
                                                           ░██                    ░██
                                                     ░███████               ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 kafka
🟩 messaging

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-messaging

Messaging on Kafka, NestJS next to Leyyo: A22, A23 and A24: event payloads checked, the call context in consumers, retries and dead letters; and a failing message on one partition next to good ones on another (nvl-822).

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each from its build in a process of its own on a free port, and send both the same requests.

```sh
npm test -w @leyyo/nest-vs-leyyo-messaging
```

It needs the container `ly-kafka-test` of the leyyo catalog and `BROKER_KAFKA_BROKERS=localhost:39095`; without the key the scenarios are skipped.

The table of what each framework answers is in the README of the repository.
