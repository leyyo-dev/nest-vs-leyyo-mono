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

    ░████░██                   ░██
   ░██                         ░██
░████████░██░██░████░███████░████████
   ░██   ░██░███   ░██         ░██
   ░██   ░██░██     ░███████   ░██
   ░██   ░██░██           ░██  ░██
   ░██   ░██░██     ░███████    ░████

               ░██                       ░██
                                         ░██
░█████████████ ░██░████████ ░██    ░██░████████░███████
░██   ░██   ░██░██░██    ░██░██    ░██   ░██  ░██    ░██
░██   ░██   ░██░██░██    ░██░██    ░██   ░██  ░█████████
░██   ░██   ░██░██░██    ░██░██   ░███   ░██  ░██
░██   ░██   ░██░██░██    ░██ ░█████░██    ░████░███████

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
🟩 serverless
🟩 cold-start

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/vs-nest-first-minute-leyyo

The first minute of a serverless function: the Leyyo application of the topic. It is the
application of `../../lazy-curve/leyyo`, twenty feature areas with a real npm package each;
nothing of it is written a second time. This workspace builds three of its entries into its own
`dist/` and bundles each into one file.

```sh
npm run build -w @leyyo/vs-nest-first-minute-leyyo   # tsc, then commands/bundle.cjs
npm start -w @leyyo/vs-nest-first-minute-leyyo       # dist/main.js; PORT, 8040 by default
node dist-bundle/main.mjs                                  # in this folder: the same row from one file
```

| Entry                | Row                                                         | Routes          |
| -------------------- | ----------------------------------------------------------- | --------------- |
| `dist/main.js`       | `@Lazy()` controllers, mounted from `src/leyyo/gen/lazy.ts` | `/{area}`       |
| `dist/units-main.js` | units, taken through `lazyEntry`                            | `/units/{area}` |
| `dist/eager-main.js` | eager controllers                                           | `/eager/{area}` |

`tsconfig.json` names the three entries of `../../lazy-curve/leyyo/src` as its `files`, and
`tsconfig.build.json` builds them into `dist/` here, so this topic does not read or write the
`dist/` of lazy-curve. `commands/bundle.cjs` is what the Leyyo side writes to be bundled: esbuild
with `keepNames`, a `createRequire` banner and the data files of pdfkit copied beside the bundles
(`dist-bundle/`).

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
