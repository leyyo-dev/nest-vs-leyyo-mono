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
🟩 cycles

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-cycles-leyyo

Circular dependencies: the Leyyo application of the topic: Leyyo on the `node:http` server, one entry point per case and variant.

```sh
npm run build -w @leyyo/nest-vs-leyyo-cycles-leyyo
npm start -w @leyyo/nest-vs-leyyo-cycles-leyyo   # dist/two-services.fixed.main.js; PRJ_PORT, 7261 by default
node dist/eager.naive.main.js                    # in this folder: any other variant
```

| Entry points (`src/*.main.ts`)                                         | Case                                                     |
| ---------------------------------------------------------------------- | -------------------------------------------------------- |
| `two-services.naive`, `.fixed`, `.fixed.moved`, `.both`, `.both.moved` | 1: two services that use each other                      |
| `ring.naive`, `ring.fixed`                                             | 2: a ring of three services                              |
| `import-cycle.naive`, `.reordered`, `.fixed`                           | 3: two files that import each other                      |
| `split`                                                                | 4: no modules; the split of the NestJS modules, as it is |
| `eager.naive`, `eager.at-start`, `eager.named`, `eager.fixed`          | 5: `inject()` at construction                            |
| `factories.naive`, `factories.fixed`                                   | 6: two async factories                                   |

The `naive` variants of cases 1 to 3, `two-services.fixed.moved`, `eager.at-start`, `eager.named`
and `factories.naive` stop on purpose; `eager.naive` starts and answers 500.

`src/assets/leyyo/types.json` is written by `npx leyyo gen` in this folder (`@leyyo/cli` 2.0.115)
and committed; the build copies it to `dist/assets`. Run it again after a change to a class with
`@Fqn` that calls `inject()`: `eager.named` stops at the start because of its `injects`.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
