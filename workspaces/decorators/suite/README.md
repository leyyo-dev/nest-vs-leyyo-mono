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

       ░██                                                ░██
       ░██                                                ░██
 ░████████ ░███████  ░███████  ░███████ ░██░████░██████░████████░███████ ░██░████░███████
░██    ░██░██    ░██░██    ░██░██    ░██░███         ░██  ░██  ░██    ░██░███   ░██
░██    ░██░█████████░██       ░██    ░██░██     ░███████  ░██  ░██    ░██░██     ░███████
░██   ░███░██       ░██    ░██░██    ░██░██    ░██   ░██  ░██  ░██    ░██░██           ░██
 ░█████░██ ░███████  ░███████  ░███████ ░██     ░█████░██  ░████░███████ ░██     ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 decorators

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-decorators

Decorator utilities, NestJS next to Leyyo: three decorators of the team, the lookups of the start, and four mistakes with them.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each entry point from its build in a process of its own on a free port, and assert how it ended,
what it printed and what its lookups answered.

```sh
npm test -w @leyyo/nest-vs-leyyo-decorators
```

It needs no container.

| File                    | What                                              | Scenarios            |
| ----------------------- | ------------------------------------------------- | -------------------- |
| `test/lookups.test.ts`  | the lookups, the community row, the plain classes | nvl-t165 to nvl-t169 |
| `test/mistakes.test.ts` | the four mistakes, typed and checked by hand      | nvl-t170 to nvl-t178 |
| `test/code.test.ts`     | the lines each side writes                        | nvl-t179 to nvl-t181 |

The results, the messages and what was not measured are in `../README.md`.
