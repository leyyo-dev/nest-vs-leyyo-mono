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

   ░██                        ░██   ░██
   ░██                        ░██
░████████░███████  ░███████░████████░██░████████  ░████████
   ░██  ░██    ░██░██         ░██   ░██░██    ░██░██    ░██
   ░██  ░█████████ ░███████   ░██   ░██░██    ░██░██    ░██
   ░██  ░██              ░██  ░██   ░██░██    ░██░██   ░███
    ░████░███████  ░███████    ░████░██░██    ░██ ░█████░██
                                                        ░██
                                                  ░███████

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
🟩 testing

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-testing-leyyo

Tests a team writes: the Leyyo application of the topic and its own unit and e2e tests. The shop
confirms an order (`POST /orders/:id/confirm`, a manager only); `OrderService` has three
dependencies: `OrderRepository`, `MailSender` and `Clock`.

```sh
npm test -w @leyyo/nest-vs-leyyo-testing-leyyo    # the team's tests: test/*.test.ts
npm run build -w @leyyo/nest-vs-leyyo-testing-leyyo
npm start -w @leyyo/nest-vs-leyyo-testing-leyyo   # dist/main.js; PRJ_PORT, SECURITY_JWT_SECRET
npx vitest run -c vitest.variants.config.ts       # in this folder: the observations
```

| Folder or file                | What                                                                                 |
| ----------------------------- | ------------------------------------------------------------------------------------ |
| `src/`                        | the application; `src/shop.ts` is what `main.ts` and the e2e tests both load         |
| `test/order.service.test.ts`  | the unit test (nvl-48), as the README of `@leyyo/test` tells: `mockOf`, `useTestApp` |
| `test/orders.e2e.test.ts`     | the e2e test (nvl-49): `inject`, tokens signed with jose and a key made for the run  |
| `test/variants/`              | one observation per file; three of their tests fail on purpose (velo-t24, t25, t27)  |
| `src/assets/changes/renamed/` | the application after `MailSender.send` became `sendMail`                            |
| `src/assets/changes/fourth/`  | the application after `StockClient` became the fourth dependency, and a test for it  |
| `vitest.config.ts`            | Vitest with an esbuild plugin for the standard decorators                            |
| `vitest.variants.config.ts`   | the same, with `test/variants/` included                                             |

The suite of the topic, `../suite`, runs these tests as processes next to the other framework's
and lays each change over a copy of the application; the results are in `../README.md`.
