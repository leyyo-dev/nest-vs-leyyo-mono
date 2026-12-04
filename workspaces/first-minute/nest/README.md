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
░████████  ░███████  ░███████░████████
░██    ░██░██    ░██░██         ░██
░██    ░██░█████████ ░███████   ░██
░██    ░██░██              ░██  ░██
░██    ░██ ░███████  ░███████    ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 nestjs
🟩 velo
🟩 serverless
🟩 cold-start

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-first-minute-nest

The first minute of a serverless function: the NestJS application of the topic. It is the
application of `../../lazy-curve/nest`, twenty feature areas with a real npm package each, on
Express; nothing of it is written a second time. This workspace builds two of its entries into
its own `dist/` and bundles each into one file.

```sh
npm run build -w @leyyo/nest-vs-leyyo-first-minute-nest   # tsc, then commands/bundle.cjs
npm start -w @leyyo/nest-vs-leyyo-first-minute-nest       # dist/eager-main.js; PORT, 7262 by default
node dist-bundle/lazy-main.mjs                            # in this folder: the lazy row from one file
```

| Entry                | Row                                                              |
| -------------------- | ---------------------------------------------------------------- |
| `dist/eager-main.js` | one module per area, imported by the application module          |
| `dist/lazy-main.js`  | the controllers load their area's module with `LazyModuleLoader` |

`tsconfig.json` names the two entries of `../../lazy-curve/nest/src` as its `files`, and
`tsconfig.build.json` builds them into `dist/` here with `tsc`, so this topic does not read or
write the `dist/` of lazy-curve. `commands/bundle.cjs` is what the NestJS side writes to be
bundled: esbuild with the list of NestJS's optional packages as `external`, a `createRequire`
banner and the data files of pdfkit copied beside the bundles (`dist-bundle/`).

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
