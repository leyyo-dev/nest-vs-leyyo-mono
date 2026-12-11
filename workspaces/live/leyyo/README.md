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
🟩 live

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-live-leyyo

Changes while running: the Leyyo application of the topic: Leyyo on the `node:http` server, the
hub over HTTP for log levels and config, the webhook of the text server for texts.

```sh
npm run build -w @leyyo/nest-vs-leyyo-live-leyyo
npm start -w @leyyo/nest-vs-leyyo-live-leyyo   # dist/main.js; PRJ_PORT, 7261 by default
```

| Entry point (`src/*.main.ts`) | What it is                                                                         |
| ----------------------------- | ---------------------------------------------------------------------------------- |
| `main`                        | the shop: `/logs/:run`, `/limits`, `PATCH /orders/:orderId`, `/leyyo/i18n/changes` |
| `with-security`               | the same with `@leyyo/security` and one `@Public()` route; stops at its start      |

It needs a central application (`PRJ_HOOK_SERVER_URL`, `HUB_VERIFY_KEY`) and a text server
(`TEXTS_SERVER_URL`, `TEXTS_WEBHOOK_SECRET`); the suite plays both.

The application has no database and the webhook needs none: `textWebhookApi` keeps no ids of the
notices it handled (`ids: false` by default since `@leyyo/i18n-webhook` 2.0.18), so the process
starts in every `DEPLOY_ENV` with no store and no `WEBHOOK_RECEIVER_MEMORY_REASON`; a repeated
notice only reads the texts again. On `@leyyo/webhook-receiver` 0.1.9 the start was refused
outside `development` and `test` (`leyyo.webhook.receiver.memory-refused`); fixed in
`@leyyo/i18n-webhook` 2.0.18. `ids: 'main'` turns the deduplication back on, with a store
(`WebhookReceiverRecords` of `@leyyo/webhook-receiver-records`) or a stated reason.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
