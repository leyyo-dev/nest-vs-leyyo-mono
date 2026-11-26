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

░██                                                                     ░██
░██                                                                     ░██
░██ ░██████  ░█████████░██    ░██       ░████████  ░███████  ░███████░████████
░██      ░██      ░███ ░██    ░██░██████░██    ░██░██    ░██░██         ░██
░██ ░███████    ░███   ░██    ░██       ░██    ░██░█████████ ░███████   ░██
░██░██   ░██  ░███     ░██   ░███       ░██    ░██░██              ░██  ░██
░██ ░█████░██░█████████ ░█████░██       ░██    ░██ ░███████  ░███████    ░████
                              ░██
                        ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 lazy-loading

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-lazy-nest

Lazy loading: the NestJS applications of the topic, NestJS 12 on Express, both on the same five
area services (`src/areas`): `dist/eager-main.js` imports the areas as modules (`src/eager`),
`dist/lazy-main.js` loads them with `LazyModuleLoader` as its documentation shows (`src/lazy`).

```sh
npm run build -w @leyyo/nest-vs-leyyo-lazy-nest
npm start -w @leyyo/nest-vs-leyyo-lazy-nest              # eager modules; PORT, 7262 by default
npm run start:lazy -w @leyyo/nest-vs-leyyo-lazy-nest     # LazyModuleLoader
```

The `import()` calls of `src/lazy` name the built `.js` files, as `nest new` writes its imports:
TypeScript 6 left `.ts` in a dynamic import inside these legacy-decorated classes, where
`rewriteRelativeImportExtensions` rewrote the static ones.

The suite of the topic, `../suite`, and `../commands/lazy.cjs` run them next to the Leyyo
application.
