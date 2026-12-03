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

░██                                                                ░██░██
░██                                                                ░██░██
░██ ░███████ ░██    ░██░██    ░██ ░███████         ░███████  ░████████░██    ░██
░██░██    ░██░██    ░██░██    ░██░██    ░██░██████░██       ░██    ░██░██   ░██
░██░█████████░██    ░██░██    ░██░██    ░██        ░███████ ░██    ░██░███████
░██░██       ░██   ░███░██   ░███░██    ░██              ░██░██   ░███░██   ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████         ░███████  ░█████░██░██    ░██
                    ░██       ░██
              ░███████  ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo velo nestjs comparison sdk

🟦 typescript

🟥 x-bare-app x-mr-child

# @leyyo/nest-vs-leyyo-sdk

Two microservices, one using the SDK of the other, NestJS next to Leyyo: what the caller writes, what a remote error is in its catch, and what an old SDK sees after the service changed.

The scenarios of the topic: they build the six packages of `../leyyo` and `../nest` (and the
shared workspace) in the order a registry would force (the SDK, the inventory, the orders), start
the inventory of a row in one of its versions and the orders service of the row, each from its
build in a process of its own on a free port, and assert what orders answered, what its `catch`
held and what the processes printed; for the compile time they type-check the unchanged orders
source against another version of the SDK.

```sh
npm test -w @leyyo/nest-vs-leyyo-sdk
```

It needs no container.

| File                    | Part                                                                                                                         | Scenarios            |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| `test/sdk.test.ts`      | A: the call, the code, the error in the `catch`, a third service, the language, a 5xx, a timeout, no inventory, what travels | nvl-t362 to nvl-t372 |
| `test/versions.test.ts` | B: a new field, a renamed field and a new error, with the old SDK and against the new                                        | nvl-t373 to nvl-t379 |

The results, the messages and what was not measured are in `../README.md`.
