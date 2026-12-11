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
🟩 idempotency

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-idempotency-nest

Idempotency: the NestJS applications of the topic: the charges of the Velo web shop as a NestJS 12 application, each route idempotent by the `Idempotency-Key` header, with `@nestjs/idempotency` and with an interceptor written by hand.

```sh
npm run build -w @leyyo/nest-vs-leyyo-idempotency-nest
npm start -w @leyyo/nest-vs-leyyo-idempotency-nest   # dist/main.js; PORT 7262 by default
node dist/hand.main.js                               # in this folder: any other variant
```

| Entry point (`src/*.main.ts`) | What it is                                                                                                                           |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `main`                        | `@nestjs/idempotency` as its documentation writes it: `IdempotencyModule.forRoot()`, `@Idempotent()` on the routes (`src/official/`) |
| `hand.main`                   | no package: `@UseInterceptors(IdempotencyInterceptor)`, an interceptor of the application with a `Map` (`src/hand/`)                 |
| `scoped.main`                 | signed-in callers (`AuthGuard` on `@nestjs/jwt`, `JWT_SECRET`) and `scope: (req) => req.user?.sub` (`src/secured/`)                  |
| `unscoped.main`               | the same without the `scope` option                                                                                                  |

`main` keeps its records in the default `InMemoryIdempotencyStore`; with `NODE_ENV=production`
it does not start, unless `IDEMPOTENCY_IN_MEMORY=true` sets the `allowInMemoryStorage` option.
`IDEMPOTENCY_TTL_MS` sets the `ttl` option (24 hours by default).

`GET /ledger` answers how many charges and refunds were booked; `POST /ledger/provider` with
`{ "mode": "declined" | "down" | "late" }` makes the payment provider decline the next charge
(402), fail before it (500) or fail after it was made (500).

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
