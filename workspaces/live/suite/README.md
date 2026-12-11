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

░██                                               ░██░██
░██                                               ░██
░██ ░███████ ░██    ░██░██    ░██ ░███████        ░██░██░██    ░██ ░███████
░██░██    ░██░██    ░██░██    ░██░██    ░██░██████░██░██░██    ░██░██    ░██
░██░█████████░██    ░██░██    ░██░██    ░██       ░██░██ ░██  ░██ ░█████████
░██░██       ░██   ░███░██   ░███░██    ░██       ░██░██  ░██░██  ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████        ░██░██   ░███    ░███████
                    ░██       ░██
              ░███████  ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 live

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-live

Changes while running, NestJS next to Leyyo: the suite builds both applications, starts two
processes of each, plays the sender (a fake central application, a fake text server, files and
routes) and asserts what both processes do.

```sh
npm test -w @leyyo/nest-vs-leyyo-live
```

The Leyyo processes run as `DEPLOY_ENV=staging` (`test/pods.ts`) with no database and no
`WEBHOOK_RECEIVER_MEMORY_REASON`: nvl-t290 asserts that they start so, that no
`leyyo.webhook.receiver.memory*` line is written and that a notice repeated with the same
`webhook-id` runs again (`@leyyo/i18n-webhook` 2.0.18 on `@leyyo/webhook-receiver` 0.1.10; on
0.1.9 the start was refused).

Test ids nvl-t282 to nvl-t301. The results are in `../README.md`.
