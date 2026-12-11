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
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 idempotency

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-idempotency

Idempotency, NestJS next to Leyyo: the same POST twice with one `Idempotency-Key`.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each variant from its build in a process of its own on a free port, send `POST /charges` with
`fetch` (`test/calls.ts`) and assert what each request got and how many charges the application
booked.

```sh
npm test -w @leyyo/nest-vs-leyyo-idempotency
```

It needs no container: every row keeps its keys in the memory of its process.

| File                 | Part                                                                                          | Scenarios            |
| -------------------- | --------------------------------------------------------------------------------------------- | -------------------- |
| `test/retry.test.ts` | the same POST again: twice, at once, another body, after a 500, a 402, a 422                  | nvl-t562 to nvl-t568 |
| `test/keys.test.ts`  | no key, a required key, keys that are not valid, one key on two routes                        | nvl-t569 to nvl-t571 |
| `test/store.test.ts` | the lifetime, a restart, two processes, no store set up, memory outside development, the user | nvl-t572 to nvl-t576 |

The results, the messages and what was not measured are in `../README.md`.
