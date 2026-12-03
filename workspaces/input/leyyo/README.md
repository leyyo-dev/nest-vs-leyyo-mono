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

░██                                 ░██
                                    ░██
░██░████████ ░████████ ░██    ░██░████████
░██░██    ░██░██    ░██░██    ░██   ░██
░██░██    ░██░██    ░██░██    ░██   ░██
░██░██    ░██░███   ░██░██   ░███   ░██
░██░██    ░██░██░█████  ░█████░██    ░████
             ░██
             ░██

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
🟩 input

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-input-leyyo

Hostile input: the Leyyo application of the topic: Leyyo on the `node:http` server, one entry point per variant.

```sh
npm run build -w @leyyo/nest-vs-leyyo-input-leyyo
npm start -w @leyyo/nest-vs-leyyo-input-leyyo   # dist/naive.main.js; PRJ_PORT, 7261 by default
node dist/dos.main.js                           # in this folder: any other entry point
```

| Entry point (`src/*.main.ts`) | What it is                                                                                       |
| ----------------------------- | ------------------------------------------------------------------------------------------------ |
| `naive`                       | `PATCH /customers/:id` writes every field of its DTO, `role` included                            |
| `field-rule`                  | `@CanUpdate({ role: ['admin'] })` on `role`, the naive handler                                   |
| `authorize-write`             | the field rule and `fieldGuard.authorizeWrite` before the write                                  |
| `authorize-write.credit`      | later: `creditCents` joined the DTO without a field rule                                         |
| `dos`                         | `POST /orders` with a DTO, open to anyone, and the test-only `GET /test/ping`, `GET /test/usage` |

Who is calling: one bearer scheme of `PlainSecurityProvider` over two fixed tokens
(`src/shop/token-security.ts`), `customer-token` (the customer `c-1`) and `admin-token`; the role
of the caller is written to `ROLES`. It stands in for an authentication, which is not the subject.

`dos` reads `SHOP_BODY_LIMIT_BYTES` (the `bodyLimitBytes` of `.http(...)`; the default of
`@leyyo/server` without it) and the `INPUT_MAX_*` keys of `@leyyo/core`.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
