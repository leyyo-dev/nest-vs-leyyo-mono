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
 ░███████ ░██░████░██    ░██ ░████████
░██    ░██░███    ░██    ░██░██    ░██
░██       ░██     ░██    ░██░██    ░██
░██    ░██░██     ░██   ░███░██   ░███
 ░███████ ░██      ░█████░██ ░█████░██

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
🟩 crud

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-crud-nest

A CRUD endpoint and its changes: the NestJS application of the topic: NestJS 12 on Express, the
bike service in one folder per state and the sales desk that calls it.

```sh
npm run build -w @leyyo/nest-vs-leyyo-crud-nest
npm start -w @leyyo/nest-vs-leyyo-crud-nest   # dist/server.v1.main.js; PORT
node dist/server.color.main.js                # in this folder: any other state
```

The build runs twice: `tsc` for the documented row, and `nest build` with the CLI plugin of
`@nestjs/swagger` (`nest-cli.plugin.json`, `tsconfig.plugin.json`) for `src/plugin`, whose
sources have no `@ApiProperty()`.

| Entry point (`src/*.main.ts`) | What                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------- |
| `server.v1`                   | the bike service as first written (`src/v1`), what `nest g resource` gives, filled in |
| `server.color`                | `Bike.color` added in every place (`src/color`)                                       |
| `server.forgot-entity`        | `color` not added to the entity                                                       |
| `server.forgot-validator`     | `color` in `CreateBikeDto` without its class-validator decorators                     |
| `server.forgot-api-property`  | `color` without `@ApiProperty()`                                                      |
| `server.cents`                | `price` renamed to `priceCents` (`src/cents`)                                         |
| `plugin/server.v1`, `.color`  | the same service built with the Swagger plugin                                        |
| `client`                      | the sales desk (`src/client`) with its hand-written client and types                  |

`src/assets/unbuilt/forgot-create-dto` is the `color` state without the field in `CreateBikeDto`;
it does not compile, which is what the suite asserts with its own `tsconfig.json`.
`src/assets/frontend/bike-card.ts` is the front end, checked against generated types.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
