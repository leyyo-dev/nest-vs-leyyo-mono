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
🟩 testing

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-testing-nest

Tests a team writes: the NestJS application of the topic and its own unit and e2e tests. The shop
confirms an order (`POST /orders/:id/confirm`, a manager only); `OrderService` has three
dependencies: `OrderRepository`, `MailSender` and `Clock`.

```sh
npm test -w @leyyo/nest-vs-leyyo-testing-nest    # the team's tests: test/*.test.ts
npm run build -w @leyyo/nest-vs-leyyo-testing-nest
npm start -w @leyyo/nest-vs-leyyo-testing-nest   # dist/main.js; PORT, JWT_SECRET
npx vitest run -c vitest.variants.config.ts      # in this folder: the observations
```

| Folder or file                     | What                                                                                          |
| ---------------------------------- | --------------------------------------------------------------------------------------------- |
| `src/`                             | the application: the `AuthGuard` and `RolesGuard` of the documentation, `@nestjs/jwt`         |
| `test/order.service.test.ts`       | the unit test (nvl-48), as the "Testing" page tells: `Test.createTestingModule`, `useValue`   |
| `test/orders.e2e.test.ts`          | the e2e test (nvl-49): supertest against `app.getHttpServer()`, tokens signed by `JwtService` |
| `test/variants/use-mocker.test.ts` | the unit test with `useMocker` and `jest-mock`, as the "Testing" page writes it               |
| `test/variants/suites.test.ts`     | the unit test with Suites (`@suites/unit`), the community row                                 |
| `test/variants/`                   | one observation per file; two of their tests fail on purpose (velo-t24, t27)                  |
| `src/assets/changes/renamed/`      | the application after `MailSender.send` became `sendMail`                                     |
| `src/assets/changes/fourth/`       | the application after `StockClient` became the fourth dependency                              |
| `vitest.config.ts`                 | Vitest with `unplugin-swc`, the "SWC" recipe of the documentation                             |
| `vitest.variants.config.ts`        | the same, with `test/variants/` included and `globals` for Suites                             |

The documentation's own runner is Jest; what differs here is in `../README.md`. The suite of the
topic, `../suite`, runs these tests as processes next to the other framework's and lays each change
over a copy of the application.
