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

The scenarios of the topic: they build `../leyyo`, `../nest` and `../official/nest` (and the shared workspace), start
each from its build in a process of its own on a free port, and send both the same requests. The
secret is made for the run.

```sh
npm test -w @leyyo/nest-vs-leyyo-webhook
```

It needs no container.

| Row                                  | What it is                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leyyo                                | `@VerifyWebhook({ scheme: 'github', secrets })` on the route; the handled ids in memory (`webhookReceivers.attachMemory`)                                                                                                                                                                                                                                                                                        |
| Leyyo with `@leyyo/security`         | the same with `@Public()` next to it, as the README of `@leyyo/webhook-receiver` says for an application that secures every route                                                                                                                                                                                                                                                                                |
| NestJS                               | `rawBody: true` in `NestFactory.create`, a guard over `RawBodyRequest.rawBody` with `createHmac` and `timingSafeEqual` (57 lines)                                                                                                                                                                                                                                                                                |
| NestJS, parsed JSON                  | the same guard over `JSON.stringify(request.body)`                                                                                                                                                                                                                                                                                                                                                               |
| NestJS without `rawBody`             | the guard of the raw body without `rawBody: true`                                                                                                                                                                                                                                                                                                                                                                |
| NestJS, `@nestjs/webhooks`           | the official package (`official/nest`): `WebhooksModule.forRoot({ outgoing: false, receivers: { github: { scheme: 'github', secret } } })`, `@VerifyWebhook('github')` and `@WebhookPayload()` on the route, `rawBody: true`, the inbox of `OutboxModule.forRoot({ relay: { enabled: false } })` in memory for the ids; the module is 32 lines with its comments and both receivers, in place of the guard of 57 |
| `@nestjs/webhooks`, signed id        | the same with `id: (payload) => \`push:${payload.after}\`` on the receiver, the id read from the signed body, as the chapter advises for GitHub                                                                                                                                                                                                                                                                  |
| `@nestjs/webhooks` without `rawBody` | the same module, `NestFactory.create` without `rawBody: true`                                                                                                                                                                                                                                                                                                                                                    |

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
  push runs once within `keepMs` (24 hours): the hand-written NestJS row runs a redelivery again
  unless the handler keeps the deliveries itself. Since `@nestjs/webhooks` 1.0.1 the official
  package closes most of this gap; see below.
- **Fixed finding** (nvl-t1005, reported for nvl-t291 before). In an application that loads
  `@leyyo/security`, the documented `@Public()` next to `@VerifyWebhook` did not let it start up
  to `@leyyo/security` 2.0.48; since 2.0.49 it starts and checks the signature (204 signed, 401
  forged). The main application of this topic loads no `@leyyo/security`. On the start of the main
  entry Leyyo writes two developer warnings: the probe route `GET /hooks/pushes` has no rule
  (`leyyo.server.route.unsecured`, `leyyo.core.security.none`), and the ids are in memory
  (`leyyo.webhook.receiver.memory`, also with a reason in `test`).

## The official package: `@nestjs/webhooks`

`@nestjs/webhooks` 1.0.1 (2026-12, the maintainers of `@nestjs/core`) verifies incoming webhooks
on the raw body (Standard Webhooks, Stripe, GitHub, a scheme of one's own) and deduplicates their
ids through the inbox of `@nestjs/outbox` 1.0.1, its peer. The scenarios of `webhook.test.ts`, sent
to it (`official.test.ts`):

| Call                                                    | Leyyo                                                                                        | NestJS, `@nestjs/webhooks`                                                                                                                |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| a push signed over its bytes (nvl-t1074)                | 204                                                                                          | 204; the package reads the raw body itself, there is no guard to write                                                                    |
| `rawBody: true` forgotten (nvl-t1074)                   | nothing to forget                                                                            | **500** and an `ERROR [WebhooksModule]` line that names the option, at the first push; the hand-written guard answered 401 without a line |
| one byte changed, another secret, no header (nvl-t1075) | 401 `WebhookSignatureInvalidError`, `WebhookHeaderAbsentError`                               | 401 `Webhook signature verification failed` for every case; the reason goes to the `verification-failed` event only, no line in the log   |
| a redelivery, the same `X-GitHub-Delivery` (nvl-t1118)  | runs once                                                                                    | runs once                                                                                                                                 |
| a replay with a new delivery header (nvl-t1118)         | runs once                                                                                    | **runs twice** on the default receiver (its id is the unsigned header, as the type documents); once with the id read from the signed body |
| `NODE_ENV=production`, the ids in memory (nvl-t1119)    | starts: `attachMemory` takes a reason, the warning `leyyo.webhook.receiver.memory.exception` | **refuses the start**: `OutboxStorage: no store is registered for inbox` with the stores to register, unless `allowInMemoryStorage: true` |

- **Where NestJS is now equal.** With the package the signature over the raw body and the
  deduplication of a redelivery need no code of their own: one receiver in the module and one
  decorator on the route, as on Leyyo. The 57 lines of the hand-written guard and its silent
  mistakes (the parsed JSON, a forgotten `rawBody` answered 401) are gone; the row that breaks
  silently is no longer the documented one.
- **Where NestJS is ahead.** A forgotten `rawBody: true` is named in the log at the first push.
  In production a store in memory is refused at the start, where Leyyo starts once a reason is
  given (a warning, prd.12). The package also sends webhooks (signed the Standard Webhooks way,
  retried after the transaction commits, with SSRF protection), which this topic does not measure.
- **Where Leyyo is ahead.** The answer names the cause of a 401, the default id of a GitHub push
  is not an unsigned header, so a replay with a new delivery header is skipped without an option,
  and the setup is one decorator and one call (`webhookReceivers.attachMemory`) against a module of
  two packages.
- Not measured on the official row: its stores on a database (`@nestjs/webhooks/postgres`), the
  sending side, a secret rotation, several processes. No timing row was taken; a figure would be
  measured alone.

Tested on the official row (2026-12-25): `@nestjs/core`, `@nestjs/common` and
`@nestjs/platform-express` 12.7.6, `@nestjs/webhooks` 1.0.1, `@nestjs/outbox` 1.0.1; Leyyo as below.

Tested on `@leyyo/core` 2.0.236, `@leyyo/server` 2.0.112, `@leyyo/webhook-receiver` 0.1.10,
`@leyyo/webhook-signature` 0.1.13; NestJS 12.6.3 (the hand-written rows hold on 12.7.6, 2026-12-25).

Not measured: the other schemes (Stripe, Slack, Shopify, QStash, Standard Webhooks), the store of
ids on a database, a secret rotation, several processes.
