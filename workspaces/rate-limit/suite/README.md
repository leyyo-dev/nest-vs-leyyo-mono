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

                  ░██                   ░██░██               ░██   ░██
                  ░██                   ░██                        ░██
░██░████░██████░████████░███████        ░██░██░█████████████ ░██░████████
░███         ░██  ░██  ░██    ░██░██████░██░██░██   ░██   ░██░██   ░██
░██     ░███████  ░██  ░█████████       ░██░██░██   ░██   ░██░██   ░██
░██    ░██   ░██  ░██  ░██              ░██░██░██   ░██   ░██░██   ░██
░██     ░█████░██  ░████░███████        ░██░██░██   ░██   ░██░██    ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 rate-limit

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-rate-limit

Rate limit, NestJS next to Leyyo: the same limit on HTTP, GraphQL, WebSocket and gRPC.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each variant from its build in a process of its own on free ports, call it over the four
transports (`test/clients.ts`: `fetch`, the `ws` library, `@grpc/grpc-js` with the `.proto` of the
side) and assert what each call got.

```sh
npm test -w @leyyo/nest-vs-leyyo-rate-limit
```

It needs no container. `test/window.test.ts` waits for two windows of ten seconds.

| File                        | Part                                      | Scenarios            |
| --------------------------- | ----------------------------------------- | -------------------- |
| `test/refusal.test.ts`      | call 6 on each transport, and the log     | nvl-t322 to nvl-t326 |
| `test/budget.test.ts`       | what one budget covers                    | nvl-t327 to nvl-t330 |
| `test/caller.test.ts`       | who is one caller, behind a proxy and not | nvl-t331 to nvl-t334 |
| `test/window.test.ts`       | when the window ends                      | nvl-t335, nvl-t336   |
| `test/nest-recipes.test.ts` | the NestJS recipes outside HTTP           | nvl-t337, nvl-t338   |

The results, the messages and what was not measured are in `../README.md`.
