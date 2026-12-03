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

                                ░██                               ░██
                                ░██                               ░██
 ░███████  ░███████ ░████████░████████░██░████░██████  ░███████░████████
░██    ░██░██    ░██░██    ░██  ░██   ░███         ░██░██    ░██  ░██
░██       ░██    ░██░██    ░██  ░██   ░██     ░███████░██         ░██
░██    ░██░██    ░██░██    ░██  ░██   ░██    ░██   ░██░██    ░██  ░██
 ░███████  ░███████ ░██    ░██   ░████░██     ░█████░██░███████    ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 contract

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-contract

An HTTP API contract and its client, NestJS next to Leyyo: what each side writes for three routes, and what an unchanged client sees after the server changed.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
the stock service of a row in one of its states and the desk of the row, each from its build in a
process of its own on a free port, and assert what the desk answered and printed; for the compile
time they type-check the unchanged desk against the contract of another state.

```sh
npm test -w @leyyo/nest-vs-leyyo-contract
```

It needs no container.

| File                    | Part                                                    | Scenarios            |
| ----------------------- | ------------------------------------------------------- | -------------------- |
| `test/contract.test.ts` | A: the three routes, the code, a moved route            | nvl-t145 to nvl-t149 |
| `test/sync.test.ts`     | B: errors across services, the three changes, the start | nvl-t150 to nvl-t160 |

The results, the messages and what was not measured are in `../README.md`.
