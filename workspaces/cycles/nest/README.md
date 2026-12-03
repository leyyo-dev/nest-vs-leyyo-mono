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
░████████  ░███████  ░███████░████████
░██    ░██░██    ░██░██         ░██
░██    ░██░█████████ ░███████   ░██
░██    ░██░██              ░██  ░██
░██    ░██ ░███████  ░███████    ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 cycles

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-cycles-nest

Circular dependencies: the NestJS application of the topic: NestJS 12 on Express, in the setup its documentation gives, one entry point per case and variant.

```sh
npm run build -w @leyyo/nest-vs-leyyo-cycles-nest
npm start -w @leyyo/nest-vs-leyyo-cycles-nest   # dist/two-services.wrapper.main.js; PORT, 7262 by default
node dist/eager.naive.main.js                   # in this folder: any other variant
```

| Entry points (`src/*.main.ts`)                                     | Case                                                 |
| ------------------------------------------------------------------ | ---------------------------------------------------- |
| `two-services.naive`, `.forward-ref`, `.wrapper`, `.wrapper.moved` | 1: two services that use each other                  |
| `ring.naive`, `ring.fixed`                                         | 2: a ring of three services                          |
| `import-cycle.naive`, `.reordered`, `.fixed`                       | 3: two files that import each other                  |
| `modules.naive`, `modules.fixed`                                   | 4: two modules that import each other                |
| `eager.naive`, `eager.fixed`                                       | 5: constructor injection by token, no `forwardRef()` |
| `factories.naive`, `factories.fixed`                               | 6: two async factories                               |

The build also compiles the sources as CommonJS into `dist/commonjs/` (`tsconfig.commonjs.json`),
with the entry points of `src/cjs/` (`node dist/commonjs/cjs/modules.naive.main.js`): there a
class inside an import cycle is `undefined`, and NestJS reports it itself.

Every `naive` variant, `two-services.forward-ref` and the CommonJS `naive` ones stop on purpose.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
