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
🟩 cold-start

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-cold-start-nest

Cold start: the NestJS application of the topic, NestJS 12 on Express (the default of `nest new`)
and on Fastify (`@nestjs/platform-fastify`). Forty resources of the bike shop (`src/<plural>/`),
each laid out as `nest g resource` lays one out: a module, a controller with five routes, a
service that keeps its rows in memory, two DTOs on class-validator and an entity; `GET /ping`
beside them, and the global `ValidationPipe({ whitelist: true, transform: true })`.

```sh
npm run build -w @leyyo/nest-vs-leyyo-cold-start-nest              # tsc into dist/, then the bundles into dist-bundle/
npm start -w @leyyo/nest-vs-leyyo-cold-start-nest                  # dist/express-50.main.js; PORT, 7262 by default
npm run start:200 -w @leyyo/nest-vs-leyyo-cold-start-nest          # dist/express-200.main.js
npm run start:fastify -w @leyyo/nest-vs-leyyo-cold-start-nest      # dist/fastify-50.main.js
npm run start:fastify-200 -w @leyyo/nest-vs-leyyo-cold-start-nest  # dist/fastify-200.main.js
```

| Entry                                   | What it loads at the start                                                             |
| --------------------------------------- | -------------------------------------------------------------------------------------- |
| `dist/express-50.main.js`               | `App50Module`: the first ten resource modules                                          |
| `dist/express-200.main.js`              | `App200Module`: all forty resource modules                                             |
| `dist/fastify-50.main.js`               | `App50Module` on the Fastify adapter                                                   |
| `dist/fastify-200.main.js`              | `App200Module` on the Fastify adapter                                                  |
| `dist-bundle/naive/express-50.main.mjs` | every package inside; started by the suite only (nvl-t844)                             |
| `dist-bundle/<the same four>.mjs`       | each of the four bundled (esbuild); class-validator and class-transformer are left out |

| Route of a resource | Answer                                     |
| ------------------- | ------------------------------------------ |
| `GET /bikes`        | an array of the bikes                      |
| `GET /bikes/:id`    | the bike, or 404                           |
| `POST /bikes`       | 201 and the new bike; 400 for a wrong body |
| `PATCH /bikes/:id`  | the changed bike, or 404                   |
| `DELETE /bikes/:id` | 200, or 404                                |

The folders of the resources and the two application modules are written by
`../commands/generate.cjs` and committed; the four entry files and `src/ping.controller.ts` are
written by hand.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
