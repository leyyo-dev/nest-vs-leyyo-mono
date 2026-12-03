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

               ░██            ░██            ░██
                              ░██            ░██
░█████████████ ░██ ░███████░████████░██████  ░██    ░██░███████  ░███████
░██   ░██   ░██░██░██         ░██        ░██ ░██   ░██░██    ░██░██
░██   ░██   ░██░██ ░███████   ░██   ░███████ ░███████ ░█████████ ░███████
░██   ░██   ░██░██       ░██  ░██  ░██   ░██ ░██   ░██░██              ░██
░██   ░██   ░██░██ ░███████    ░████░█████░██░██    ░██░███████  ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 mistakes

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-mistakes

Everyday mistakes, NestJS next to Leyyo: what a developer sees after ten mistakes, one at a time and five at once.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each entry point from its build in a process of its own on a free port, and assert how it ended,
what it printed, what it answered and whether it wrote a `.TODO.md`.

```sh
npm test -w @leyyo/nest-vs-leyyo-mistakes
```

It needs no container.

| File                             | Mistake                     | Scenarios            |
| -------------------------------- | --------------------------- | -------------------- |
| `test/baseline.test.ts`          | none                        | nvl-t105             |
| `test/provider.test.ts`          | 1                           | nvl-t106             |
| `test/decorators.test.ts`        | 2, 3                        | nvl-t107 to nvl-t109 |
| `test/dto-field.test.ts`         | 4                           | nvl-t110, nvl-t111   |
| `test/routes.test.ts`            | 5                           | nvl-t112             |
| `test/env.test.ts`               | 6                           | nvl-t113, nvl-t114   |
| `test/secret-log.test.ts`        | 7                           | nvl-t115, nvl-t116   |
| `test/output.test.ts`            | 8, 9                        | nvl-t117 to nvl-t119 |
| `test/second-copy.test.ts`       | 10                          | nvl-t120             |
| `test/developer-machine.test.ts` | `IS_LOCAL=true`, `.TODO.md` | nvl-t121, nvl-t122   |
| `test/many.test.ts`              | five at once                | nvl-t123, nvl-t124   |

The results, the messages and what was not measured are in `../README.md`.
