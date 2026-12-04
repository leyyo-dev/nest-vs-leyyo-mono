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

                    ░██       ░██
                    ░██       ░██
 ░███████  ░███████ ░██ ░████████
░██    ░██░██    ░██░██░██    ░██
░██       ░██    ░██░██░██    ░██
░██    ░██░██    ░██░██░██   ░███
 ░███████  ░███████ ░██ ░█████░██

            ░██                       ░██
            ░██                       ░██
 ░███████░████████░██████  ░██░████░████████
░██         ░██        ░██ ░███       ░██
 ░███████   ░██   ░███████ ░██        ░██
       ░██  ░██  ░██   ░██ ░██        ░██
 ░███████    ░████░█████░██░██         ░████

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
🟩 cold-start

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-cold-start-leyyo

Cold start: the Leyyo application of the topic, on the `node:http` server of
`@leyyo/server-node`. Forty resources of the bike shop (`src/resources/<plural>/`), each with the
same five routes, a service that keeps its rows in memory and four DTOs; `GET /ping` beside them.

```sh
npm run build -w @leyyo/nest-vs-leyyo-cold-start-leyyo        # tsc into dist/, then the bundles into dist-bundle/
npm start -w @leyyo/nest-vs-leyyo-cold-start-leyyo            # dist/main-50.js; PRJ_PORT, 7261 by default
npm run start:200 -w @leyyo/nest-vs-leyyo-cold-start-leyyo    # dist/main-200.js
```

| Entry                      | What it loads at the start                                   |
| -------------------------- | ------------------------------------------------------------ |
| `dist/main-50.js`          | the first ten resources: 50 routes and `/ping`               |
| `dist/main-200.js`         | all forty resources: 200 routes and `/ping`                  |
| `dist-bundle/main-50.mjs`  | the same as one file (esbuild), `dist-bundle/assets/` beside |
| `dist-bundle/main-200.mjs` | the same as one file (esbuild), `dist-bundle/assets/` beside |

| Route of a resource     | Answer                                        |
| ----------------------- | --------------------------------------------- |
| `GET /bikes`            | a page: `{ items, pagination }` (`PageQuery`) |
| `GET /bikes/:bikeId`    | the bike, or 404                              |
| `POST /bikes`           | 201 and the new bike; 422 for a wrong body    |
| `PATCH /bikes/:bikeId`  | the changed bike, or 404                      |
| `DELETE /bikes/:bikeId` | 204, or 404                                   |

The folders under `src/resources/` and the two entry files are written by
`../commands/generate.cjs` and committed; `src/shop/` and `src/ping.controller.ts` are written by
hand.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
