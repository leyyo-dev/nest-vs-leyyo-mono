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
 ░███████ ░██    ░██ ░███████ ░██ ░███████  ░███████
░██    ░██░██    ░██░██    ░██░██░██    ░██░██
░██       ░██    ░██░██       ░██░█████████ ░███████
░██    ░██░██   ░███░██    ░██░██░██              ░██
 ░███████  ░█████░██ ░███████ ░██ ░███████  ░███████
                 ░██
           ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 cycles

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-cycles

Circular dependencies, NestJS next to Leyyo: two services, a ring, an import cycle, modules, eager resolution and async factories.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each variant from its build in a process of its own on a free port, and assert how it ended, what
it printed and what it answered.

```sh
npm test -w @leyyo/nest-vs-leyyo-cycles
```

It needs no container.

| File                        | Case | Scenarios            |
| --------------------------- | ---- | -------------------- |
| `test/two-services.test.ts` | 1    | nvl-t89 to nvl-t92   |
| `test/ring.test.ts`         | 2    | nvl-t93, nvl-t94     |
| `test/import-cycle.test.ts` | 3    | nvl-t95 to nvl-t97   |
| `test/modules.test.ts`      | 4    | nvl-t98, nvl-t99     |
| `test/eager.test.ts`        | 5    | nvl-t100 to nvl-t102 |
| `test/factories.test.ts`    | 6    | nvl-t103, nvl-t104   |

The results, the messages and what was not measured are in `../README.md`.
