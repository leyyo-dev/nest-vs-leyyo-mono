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

                           ░██       ░██                           ░██
                           ░██       ░██                           ░██
░██    ░██    ░██ ░███████ ░████████ ░████████  ░███████  ░███████ ░██    ░██
░██    ░██    ░██░██    ░██░██    ░██░██    ░██░██    ░██░██    ░██░██   ░██
 ░██  ░████  ░██ ░█████████░██    ░██░██    ░██░██    ░██░██    ░██░███████
  ░██░██ ░██░██  ░██       ░███   ░██░██    ░██░██    ░██░██    ░██░██   ░██
   ░███   ░███    ░███████ ░██░█████ ░██    ░██ ░███████  ░███████ ░██    ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 webhook

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-webhook

Webhook signatures, NestJS next to Leyyo: A13: the raw body next to the parsed JSON for a
signature. A GitHub `push`, signed with HMAC-SHA256 over the bytes it is sent as (indented JSON,
`X-Hub-Signature-256`).

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each from its build in a process of its own on a free port, and send both the same requests. The
secret is made for the run.

```sh
npm test -w @leyyo/nest-vs-leyyo-webhook
```

It needs no container.

| Row                          | What it is                                                                                                                        |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo                        | `@VerifyWebhook({ scheme: 'github', secrets })` on the route; the handled ids in memory (`webhookReceivers.attachMemory`)         |
| Leyyo with `@leyyo/security` | the same with `@Public()` next to it, as the README of `@leyyo/webhook-receiver` says for an application that secures every route |
| NestJS                       | `rawBody: true` in `NestFactory.create`, a guard over `RawBodyRequest.rawBody` with `createHmac` and `timingSafeEqual` (57 lines) |
| NestJS, parsed JSON          | the same guard over `JSON.stringify(request.body)`                                                                                |
| NestJS without `rawBody`     | the guard of the raw body without `rawBody: true`                                                                                 |

| Call                                                         | Leyyo                                                                                                | NestJS                                                                                                                                                           |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a push signed over its bytes (nvl-t1001)                     | 204                                                                                                  | 204 with `rawBody`; **401** over the parsed JSON (204 only for a body written as `JSON.stringify` writes it); **401** without `rawBody`, with no line in the log |
| one byte changed, another secret (nvl-t1002)                 | 401 `leyyo.webhook.signature.WebhookSignatureInvalidError`                                           | 401 with the message of the guard                                                                                                                                |
| no signature header (nvl-t1003)                              | 401 `leyyo.webhook.signature.WebhookHeaderAbsentError`                                               | 401 with the message of the guard                                                                                                                                |
| the same push delivered twice (nvl-t1004)                    | 204 twice, the handler runs once                                                                     | 204 twice, the handler runs twice                                                                                                                                |
| `@leyyo/security` loaded, `@Public()` next to it (nvl-t1005) | starts since `@leyyo/security` 2.0.49; signed 204, forged 401 (it did not start before, as nvl-t291) | no such check                                                                                                                                                    |

- **Where NestJS is equal.** With the raw body chapter followed, a guard of 57 lines checks the
  signature as `@VerifyWebhook` does: the right call passes, a changed or unsigned one is 401.
- **What breaks silently on NestJS.** The guard over the parsed JSON refuses every push GitHub
  sends, since its JSON is indented and `JSON.stringify` writes it without spaces; it passes only
  a sender that writes JSON the same way. Without `rawBody: true` the guard of the chapter has no
  bytes; written with strict TypeScript it refuses every push, again without a line in the log.
- **Where Leyyo is ahead.** The scheme is one option, the errors name the cause, and a delivered
  push runs once within `keepMs` (24 hours): NestJS runs a redelivery again unless the handler
  keeps the deliveries itself.
- **Fixed finding** (nvl-t1005, reported for nvl-t291 before). In an application that loads
  `@leyyo/security`, the documented `@Public()` next to `@VerifyWebhook` did not let it start up
  to `@leyyo/security` 2.0.48; since 2.0.49 it starts and checks the signature (204 signed, 401
  forged). The main application of this topic loads no `@leyyo/security`. On the start of the main
  entry Leyyo writes two developer warnings: the probe route `GET /hooks/pushes` has no rule
  (`leyyo.server.route.unsecured`, `leyyo.core.security.none`), and the ids are in memory
  (`leyyo.webhook.receiver.memory`, also with a reason in `test`).

Tested on `@leyyo/core` 2.0.236, `@leyyo/server` 2.0.112, `@leyyo/webhook-receiver` 0.1.10,
`@leyyo/webhook-signature` 0.1.13; NestJS 12.6.3.

Not measured: the other schemes (Stripe, Slack, Shopify, QStash, Standard Webhooks), the store of
ids on a database, a secret rotation, several processes.
