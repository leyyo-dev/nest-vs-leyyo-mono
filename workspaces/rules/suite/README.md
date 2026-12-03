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

                  ░██
                  ░██
░██░████░██    ░██░██ ░███████  ░███████
░███    ░██    ░██░██░██    ░██░██
░██     ░██    ░██░██░█████████ ░███████
░██     ░██   ░███░██░██              ░██
░██      ░█████░██░██ ░███████  ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 rules
🟩 crud

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-rules

Rules (parametric bases), NestJS next to Leyyo: one CRUD base for three entities, what stays the same across them and what one different rule costs.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each variant from its build in a process of its own on a free port, and assert what it answered
and what it printed.

```sh
npm test -w @leyyo/nest-vs-leyyo-rules
```

It needs no container.

| File            | Scenarios            |
| --------------- | -------------------- |
| `rules.test.ts` | nvl-t125 to nvl-t138 |

The results are in `../README.md`.
