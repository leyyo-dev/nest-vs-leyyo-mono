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

 ░███████ ░██ ░████████░████████ ░██    ░██░████████
░██       ░██░██    ░██░██    ░██░██    ░██░██    ░██
 ░███████ ░██░██    ░██░██    ░██░██    ░██░██    ░██
       ░██░██░██   ░███░██    ░██░██   ░███░███   ░██
 ░███████ ░██ ░█████░██░██    ░██ ░█████░██░██░█████
                    ░██                    ░██
              ░███████                     ░██

                                   ░██░██
                                      ░██
 ░███████ ░█████████████  ░██████  ░██░██
░██    ░██░██   ░██   ░██      ░██ ░██░██
░█████████░██   ░██   ░██ ░███████ ░██░██
░██       ░██   ░██   ░██░██   ░██ ░██░██
 ░███████ ░██   ░██   ░██ ░█████░██░██░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 email
🟩 queue
🟩 template
🟩 postgresql

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-signup-email

An e-mail after sign-up, NestJS next to Leyyo (nvl-47): a template, the customer's language, a queue
on PostgreSQL and retries.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each from its build in a process of its own on a free port, and send both the same requests. The
mail goes to a fake SMTP server of the suite (`test/fake-smtp.ts`, a process on `node:net`); no mail
leaves the machine.

```sh
npm test -w @leyyo/nest-vs-leyyo-signup-email
```

It needs the container `ly-postgres` of the leyyo catalog and the `SQL_POSTGRES_*` keys, and
`QUEUE_PGBOSS_PASSWORD` too: the queue reads the other keys from `SQL_POSTGRES_*`, but a password
never falls back to another key. Without `SQL_POSTGRES_HOST` the scenarios are skipped.

The tables of what each framework does are in `../README.md`.
