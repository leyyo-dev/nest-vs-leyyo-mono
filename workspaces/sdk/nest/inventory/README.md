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

                                ░██
                                ░██
░████████  ░███████  ░███████░████████
░██    ░██░██    ░██░██         ░██
░██    ░██░█████████ ░███████   ░██
░██    ░██░██              ░██  ░██
░██    ░██ ░███████  ░███████    ░████

░██                                          ░██
                                             ░██
░██░████████ ░██    ░██ ░███████ ░████████░████████░███████ ░██░████░██    ░██
░██░██    ░██░██    ░██░██    ░██░██    ░██  ░██  ░██    ░██░███    ░██    ░██
░██░██    ░██ ░██  ░██ ░█████████░██    ░██  ░██  ░██    ░██░██     ░██    ░██
░██░██    ░██  ░██░██  ░██       ░██    ░██  ░██  ░██    ░██░██     ░██   ░███
░██░██    ░██   ░███    ░███████ ░██    ░██   ░████░███████ ░██      ░█████░██
                                                                           ░██
                                                                     ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo velo nestjs sdk microservice

🟦 typescript

🟥 x-nest-app x-mr-child

# @leyyo/nest-vs-leyyo-sdk-nest-inventory

The NestJS inventory service of the Velo bike shop: it serves what its shared library describes, in four versions, hand-written and on nestia, and generates the nestia SDK.

```sh
npm run build -w @leyyo/nest-vs-leyyo-sdk-nest-inventory   # after the SDK package
npm start -w @leyyo/nest-vs-leyyo-sdk-nest-inventory       # dist/server.v1.main.js; PORT, 7262 by default
node dist/nestia/server.v1.main.js                         # in this folder: the nestia row
```

| Entry points (`src/*.main.ts`, `src/assets/nestia/*.main.ts`) | What it is                                  |
| ------------------------------------------------------------- | ------------------------------------------- |
| `server.v1`                                                   | the inventory service as first written      |
| `server.added`, `server.renamed`, `server.new-error`          | the inventory service after one change each |

| Folder (`src/`)    | Holds                                                                                                                      |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `server/{version}` | the controller and the module, on the DTO and the exceptions of that version of the shared library                         |
| `stock`            | the stock service: the rows, a slow article and one whose ledger cannot be read                                            |
| `assets/nestia`    | the nestia row: `server/{version}` on `@TypedRoute`, its types, `nestia.config.ts`, and `sdk/{version}` generated at build |

The nestia row is built by `npm run x:nestia`, a step of the build: `nestia-sdk sdk` generates
one SDK per version, `ttsc -p tsconfig.nestia.json` compiles the row as CommonJS on TypeScript 7
(the alias `native-typescript` of `package.json`) into `dist/nestia/`, and `npm run x:nestia` of
`../inventory-sdk` packs the compiled SDK into that package.

The suite of the topic, `../../suite`, runs it next to the other framework's application; the
results are in `../../README.md`.
