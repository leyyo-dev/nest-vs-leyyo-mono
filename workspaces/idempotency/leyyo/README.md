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

░██       ░██                                               ░██
          ░██                                               ░██
░██ ░████████ ░███████ ░█████████████ ░████████  ░███████░████████░███████ ░████████  ░███████ ░██    ░██
░██░██    ░██░██    ░██░██   ░██   ░██░██    ░██░██    ░██  ░██  ░██    ░██░██    ░██░██    ░██░██    ░██
░██░██    ░██░█████████░██   ░██   ░██░██    ░██░██    ░██  ░██  ░█████████░██    ░██░██       ░██    ░██
░██░██   ░███░██       ░██   ░██   ░██░███   ░██░██    ░██  ░██  ░██       ░██    ░██░██    ░██░██   ░███
░██ ░█████░██ ░███████ ░██   ░██   ░██░██░█████  ░███████    ░████░███████ ░██    ░██ ░███████  ░█████░██
                                      ░██                                                             ░██
                                      ░██                                                       ░███████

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
🟩 idempotency

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-idempotency-leyyo

Idempotency: the Leyyo application of the topic: the charges of the Velo web shop, each route idempotent by the `Idempotency-Key` header with `@Idempotent()` of `@leyyo/caller-idempotency`.

```sh
npm run build -w @leyyo/nest-vs-leyyo-idempotency-leyyo
npm start -w @leyyo/nest-vs-leyyo-idempotency-leyyo   # dist/main.js; PRJ_PORT 7261 by default
node dist/secured.main.js                             # in this folder: any other variant
```

| Entry point (`src/*.main.ts`) | What it is                                                                                                      |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `main`                        | `POST /charges`, `/refunds` (`@Idempotent()`) and `/payments` (`@Idempotent({ required: true })`), `src/keyed/` |
| `secured.main`                | `POST /charges` behind `@leyyo/security` with the `jwt` scheme (`SECURITY_JWT_SECRET`), `src/secured/`          |

No store is attached: `@leyyo/caller-idempotency` keeps the keys, and `@leyyo/lock` the running
calls, in the memory of the process, with a developer warning for each at the start. That runs
under `DEPLOY_ENV=development` and `test`; elsewhere the start fails unless a reason
is stated for both stores (`CALLER_IDEMPOTENCY_MEMORY_REASON`, `LOCK_MEMORY_REASON`): with neither,
on one `leyyo.core.MultipleError` that names both stores by their messages, without a fix (since
`@leyyo/caller-idempotency` 0.1.17); with one, on the developer error of the other store
(`leyyo.lock.memory-refused` or `leyyo.caller.idempotency.memory-refused`), which names the fix. A service of several pods attaches
`IdempotencyRecords` of `@leyyo/caller-idempotency-records` and `LockRecords` of
`@leyyo/lock-records` on its database instead. `CALLER_IDEMPOTENCY_TTL_MS` sets how long a key
lives (24 hours by default).

`GET /ledger` answers how many charges and refunds were booked; `POST /ledger/provider` with
`{ "mode": "declined" | "down" | "late" }` makes the payment provider decline the next charge
(402), fail before it (500) or fail after it was made (500).

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
