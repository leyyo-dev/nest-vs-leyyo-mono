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

 ░███████ ░██░████░███████ ░████████
░██    ░██░███   ░██    ░██░██    ░██
░██       ░██    ░██    ░██░██    ░██
░██    ░██░██    ░██    ░██░██    ░██
 ░███████ ░██     ░███████ ░██    ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 cron
🟩 postgresql

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-cron

Cron jobs, NestJS next to Leyyo: A25: a job on two replicas.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each from its build in a process of its own on a free port, and send both the same requests.

```sh
npm test -w @leyyo/nest-vs-leyyo-cron
```

It needs the container `my-postgres` of the Docker catalog and the `SQL_POSTGRES_*` keys; without `SQL_POSTGRES_HOST` the scenario is skipped.

The table of what each framework answers is in the README of the repository.
