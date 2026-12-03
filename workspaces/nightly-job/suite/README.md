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

          ░██          ░██         ░██   ░██
                       ░██         ░██   ░██
░████████ ░██ ░████████░████████░████████░██░██    ░██
░██    ░██░██░██    ░██░██    ░██  ░██   ░██░██    ░██
░██    ░██░██░██    ░██░██    ░██  ░██   ░██░██    ░██
░██    ░██░██░██   ░███░██    ░██  ░██   ░██░██   ░███
░██    ░██░██ ░█████░██░██    ░██   ░████░██ ░█████░██
                    ░██                            ░██
              ░███████                       ░███████

  ░██          ░██
               ░██
  ░██ ░███████ ░████████
  ░██░██    ░██░██    ░██
  ░██░██    ░██░██    ░██
  ░██░██    ░██░███   ░██
  ░██ ░███████ ░██░█████
  ░██
░███
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 cron
🟩 nightly-job
🟩 postgresql

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-nightly-job

A nightly job across pods, NestJS next to Leyyo (nvl-46): once a night on two pods, a pod that
dies in the run, a night missed while every pod was down, a run longer than its interval, the time
zone and the clock change.

The scenarios build `../leyyo` and `../nest` (and the shared workspace), start each entry from its
build as processes of their own, the pods, and read what they wrote into PostgreSQL.

```sh
SQL_POSTGRES_HOST=127.0.0.1 SQL_POSTGRES_PORT=35432 SQL_POSTGRES_DATABASE=... SQL_POSTGRES_USER=... \
  SQL_POSTGRES_PASSWORD=... npm test -w @leyyo/nest-vs-leyyo-nightly-job
```

It needs the container `ly-postgres` of the leyyo catalog and the `SQL_POSTGRES_*` keys; without
`SQL_POSTGRES_HOST` every scenario is skipped. Every table and schema it makes is named
`nightly_job_{run}_…` and dropped at the end.

The results are in `../README.md`.
