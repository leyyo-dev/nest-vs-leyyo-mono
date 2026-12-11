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

  ░██          ░██              ░██
               ░██              ░██
  ░██ ░███████ ░████████        ░██ ░███████ ░██    ░██░██    ░██ ░███████
  ░██░██    ░██░██    ░██░██████░██░██    ░██░██    ░██░██    ░██░██    ░██
  ░██░██    ░██░██    ░██       ░██░█████████░██    ░██░██    ░██░██    ░██
  ░██░██    ░██░███   ░██       ░██░██       ░██   ░███░██   ░███░██    ░██
  ░██ ░███████ ░██░█████        ░██ ░███████  ░█████░██ ░█████░██ ░███████
  ░██                                               ░██       ░██
░███                                          ░███████  ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 cron
🟩 nightly-job
🟩 postgresql

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-nightly-job-leyyo

A nightly job across pods: the Leyyo application of the topic. The sales report of Velo every
night at 02:00 in Europe/Istanbul, a `@Scheduler` class timed by `@leyyo/scheduler-croner`, its
runs claimed in `@leyyo/scheduler-records` (`SchedulerRecords`) and kept apart by a lock of
`@leyyo/lock-records` (`LockRecords`), both on PostgreSQL (`SQL_POSTGRES_*`).

| Entry                    | What it is                                                                                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `main.ts`                | the job as the READMEs set it up for more than one pod                                                                                                       |
| `recover.main.ts`        | the job with `delivery: 'at-least-once'` and `misfirePolicy: 'run-once'`                                                                                     |
| `memory.main.ts`         | the shared store forgotten: the runs in the memory of each pod, with a warning under `test`; as production the start fails without `SCHEDULER_MEMORY_REASON` |
| `memory-recover.main.ts` | the shared store forgotten and a job that asks for a takeover: the start fails                                                                               |
| `lockless.main.ts`       | the lock store (`LockRecords`) forgotten: the start fails                                                                                                    |
| `typo.main.ts`           | a typing mistake in the time zone: the start fails                                                                                                           |
| `dst.main.ts`            | a script: when `0 2 * * *` in Europe/Berlin is due around the clock changes                                                                                  |

```sh
npm run build -w @leyyo/nest-vs-leyyo-nightly-job-leyyo
SQL_POSTGRES_HOST=127.0.0.1 SQL_POSTGRES_PORT=35432 SQL_POSTGRES_DATABASE=... SQL_POSTGRES_USER=... \
  SQL_POSTGRES_PASSWORD=... npm start -w @leyyo/nest-vs-leyyo-nightly-job-leyyo   # PRJ_PORT, 7261 by default
```

The suite of the topic, `../suite`, runs it next to the other framework's application; the results
are in `../README.md`.
