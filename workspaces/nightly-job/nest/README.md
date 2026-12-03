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

  ░██          ░██                                              ░██
               ░██                                              ░██
  ░██ ░███████ ░████████        ░████████  ░███████  ░███████░████████
  ░██░██    ░██░██    ░██░██████░██    ░██░██    ░██░██         ░██
  ░██░██    ░██░██    ░██       ░██    ░██░█████████ ░███████   ░██
  ░██░██    ░██░███   ░██       ░██    ░██░██              ░██  ░██
  ░██ ░███████ ░██░█████        ░██    ░██ ░███████  ░███████    ░████
  ░██
░███
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 cron
🟩 nightly-job
🟩 postgresql

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-nightly-job-nest

A nightly job across pods: the NestJS application of the topic. The sales report of Velo every
night at 02:00 in Europe/Istanbul, a `@Cron` method of `@nestjs/schedule`, writing to PostgreSQL
through `@nestjs/typeorm` (`SQL_POSTGRES_*`).

| Entry             | What it is                                                                   |
| ----------------- | ---------------------------------------------------------------------------- |
| `main.ts`         | the job as the task scheduling chapter of the documentation sets it up       |
| `locked.main.ts`  | what a team adds for more than one pod: a lock in PostgreSQL written by hand |
| `boss.main.ts`    | the community row: a cron job of pg-boss through `@wavezync/nestjs-pgboss`   |
| `waiting.main.ts` | `waitForCompletion: true` on the `@Cron` method                              |
| `typo.main.ts`    | a typing mistake in the time zone: the start fails                           |
| `dst.main.ts`     | a script: when `0 2 * * *` in Europe/Berlin is due around the clock changes  |

```sh
npm run build -w @leyyo/nest-vs-leyyo-shared
npm run build -w @leyyo/nest-vs-leyyo-nightly-job-nest
SQL_POSTGRES_HOST=127.0.0.1 SQL_POSTGRES_PORT=35432 SQL_POSTGRES_DATABASE=... SQL_POSTGRES_USER=... \
  SQL_POSTGRES_PASSWORD=... npm start -w @leyyo/nest-vs-leyyo-nightly-job-nest   # PORT, 7262 by default
```

The suite of the topic, `../suite`, runs it next to the other framework's application; the results
are in `../README.md`.
