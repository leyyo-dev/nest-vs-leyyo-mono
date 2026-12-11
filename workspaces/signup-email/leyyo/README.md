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

░██
░██
░██ ░███████ ░██    ░██░██    ░██ ░███████
░██░██    ░██░██    ░██░██    ░██░██    ░██
░██░█████████░██    ░██░██    ░██░██    ░██
░██░██       ░██   ░███░██   ░███░██    ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████
                    ░██       ░██
              ░███████  ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 email
🟩 queue
🟩 template
🟩 postgresql

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-signup-email-leyyo

An e-mail after sign-up: the Leyyo application of the topic: Leyyo on the `node:http` server, the
queue on pg-boss (`@leyyo/queue-pgboss`), the job written with the customer into the outbox of
`@leyyo/outbox` on `@leyyo/outbox-sql`, the mail over SMTP (`@leyyo/email-smtp`), its body from a
Mustache template (`@leyyo/template-mustache`).

```sh
npm run build -w @leyyo/nest-vs-leyyo-signup-email-leyyo
npm start -w @leyyo/nest-vs-leyyo-signup-email-leyyo   # PRJ_PORT, 7261 by default
```

It reads `SQL_POSTGRES_*`, `QUEUE_PGBOSS_SCHEMA` and `EMAIL_SMTP_HOST`, `EMAIL_SMTP_PORT`,
`EMAIL_SMTP_FROM`. The outbox keeps its jobs in the table `leyyo_outbox` of the SQL connection: in
`development` and `test` the start makes it, elsewhere the deploy step does:

```sh
npx leyyo run core.schema -w @leyyo/nest-vs-leyyo-signup-email-leyyo
```

Without the table the application does not start there (`leyyo.outbox.missing-table`, since
`@leyyo/outbox` 2.0.5; before its port opens since 2.0.6). A sign-up wakes the relay at its commit
(since `@leyyo/outbox` 2.0.7), so the job reaches the queue at once and not at the relay's next
round; a job the relay added twice is run once (since `@leyyo/queue` 2.0.73 the worker drops a
second job of one `event-id`, kept in the table `leyyo_event` of the queue's schema).

Five entry files are five rows of the topic: `main.ts` (as the READMEs give it, the job written
with the customer through the outbox), `locale.main.ts` (with `@leyyo/i18n-locale`), `set.main.ts`
(a worker that sets the stored language without asking the policy), `direct.main.ts` (the job added
to the queue directly, as before the outbox) and `memory.main.ts` (the line that attaches the outbox
forgotten).

The suite of the topic, `../suite`, runs it next to the other framework's application.
