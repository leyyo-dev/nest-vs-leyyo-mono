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
░████████  ░███████  ░███████░████████
░██    ░██░██    ░██░██         ░██
░██    ░██░█████████ ░███████   ░██
░██    ░██░██              ░██  ░██
░██    ░██ ░███████  ░███████    ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 email
🟩 outbox
🟩 template
🟩 postgresql

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-signup-email-nest

An e-mail after sign-up: the NestJS application of the topic: NestJS 12 on Express, in the setup its
documentation gives: `@nestjs/outbox` on PostgreSQL through `@nestjs/typeorm`, `@nestjs/mail` over
SMTP with a file template, `@nestjs/i18n` for the texts.

```sh
npm run build -w @leyyo/nest-vs-leyyo-signup-email-nest
npm start -w @leyyo/nest-vs-leyyo-signup-email-nest   # PORT, 7262 by default
```

It reads `SQL_POSTGRES_*`, `OUTBOX_SCHEMA`, `OUTBOX_RELAY` (`off`: a process that only takes
sign-ups) and `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`.

The suite of the topic, `../suite`, runs it next to the other framework's application.
