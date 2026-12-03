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
queue on pg-boss (`@leyyo/queue-pgboss`), the mail over SMTP (`@leyyo/email-smtp`), its body from a
Mustache template (`@leyyo/template-mustache`).

```sh
npm run build -w @leyyo/nest-vs-leyyo-signup-email-leyyo
npm start -w @leyyo/nest-vs-leyyo-signup-email-leyyo   # PRJ_PORT, 7261 by default
```

It reads `SQL_POSTGRES_*`, `QUEUE_PGBOSS_SCHEMA` and `EMAIL_SMTP_HOST`, `EMAIL_SMTP_PORT`,
`EMAIL_SMTP_FROM`. Three entry files are three rows of the topic: `main.ts` (as the READMEs give
it), `locale.main.ts` (with `@leyyo/i18n-locale`) and `set.main.ts` (a worker that sets the stored
language without asking the policy).

The suite of the topic, `../suite`, runs it next to the other framework's application.
