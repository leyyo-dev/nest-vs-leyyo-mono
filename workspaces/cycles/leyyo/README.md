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
npm start -w @leyyo/nest-vs-leyyo-cycles-leyyo   # dist/two-services.fixed.main.js; PORT, 8040 by default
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

The `naive` variants of cases 1 to 3, `two-services.fixed.moved`, `eager.at-start` and
`factories.naive` stop on purpose; built here, `eager.naive` and `eager.named` start and answer 500.

The build runs `leyyo gen` first (since 2026-12-25), so `src/assets/leyyo/types.json` is
committed and copied to `dist/assets/leyyo/`. Every variant has an `OrdersService` and a
`PaymentsService` without `@Fqn`, and `leyyo gen` of `@leyyo/cli-manifest` 2.0.82 records no
`inject()` of a class name that two such classes share: here it warns "11 classes without an
FQN are named OrdersService (...); their inject() reads are not recorded, so the start cannot
check them for a cycle: give each an @Fqn" (and the same for `PaymentsService`) and writes the
records of `eager.named` only, so `eager.naive` would still start. Before 2.0.82 the records of
`eager.naive` made the variants without a cycle fail their start. The suite copies a variant of
case 5 into an application of its own (`../.run-*/leyyo`), runs `leyyo gen` and the build there,
and there `eager.naive` and `eager.named` stop at the start.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
