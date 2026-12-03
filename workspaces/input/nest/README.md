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
🟩 input

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-input-nest

Hostile input: the NestJS application of the topic: NestJS 12 on Express with its default body parser and one global `ValidationPipe`, one entry point per variant.

```sh
npm run build -w @leyyo/nest-vs-leyyo-input-nest
npm start -w @leyyo/nest-vs-leyyo-input-nest   # dist/naive.main.js; PORT, 7262 by default
node dist/dos.main.js                          # in this folder: any other entry point
```

| Entry point (`src/*.main.ts`) | What it is                                                                                           |
| ----------------------------- | ---------------------------------------------------------------------------------------------------- |
| `naive`                       | `PATCH /customers/:id` writes every field of its DTO, `role` included                                |
| `handler-check`               | one DTO, and an `if` on `role` in the handler                                                        |
| `second-dto`                  | `role` only in the DTO of `PATCH /admin/customers/:id`, behind the roles guard of the documentation  |
| `casl`                        | CASL (`@casl/ability`): the ability lists the fields a customer may update, the handler asks it      |
| `handler-check.credit`        | later: `creditCents` joined the DTO, the `if` was not touched                                        |
| `second-dto.credit`           | later: `creditCents` joined the profile DTO, not the admin one                                       |
| `casl.credit`                 | later: `creditCents` joined the DTO, the ability was not touched                                     |
| `dos`                         | `POST /orders` and `POST /limited/orders` (the size decorators), `GET /test/ping`, `GET /test/usage` |

`SHOP_PIPE` picks the global pipe of a run: nothing for `new ValidationPipe()`, `whitelist` for
`{ whitelist: true }`, `forbid` for `{ whitelist: true, forbidNonWhitelisted: true }`.

Who is calling: `TokenGuard` (`src/shop/token.guard.ts`), the guard of the documentation's
authentication chapter over two fixed bearer tokens, `customer-token` (the customer `c-1`) and
`admin-token`; it puts the caller on `request.user`. It stands in for an authentication, which is
not the subject.

`dos` reads `SHOP_BODY_LIMIT` and passes it to `app.useBodyParser('json', { limit })`; without it
the body parser keeps its default.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
