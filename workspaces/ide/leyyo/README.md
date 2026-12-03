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

░██                                               ░██       ░██
░██                                                         ░██
░██ ░███████ ░██    ░██░██    ░██ ░███████        ░██ ░████████ ░███████
░██░██    ░██░██    ░██░██    ░██░██    ░██░██████░██░██    ░██░██    ░██
░██░█████████░██    ░██░██    ░██░██    ░██       ░██░██    ░██░█████████
░██░██       ░██   ░███░██   ░███░██    ░██       ░██░██   ░███░██
░██ ░███████  ░█████░██ ░█████░██ ░███████        ░██ ░█████░██ ░███████
                    ░██       ░██
              ░███████  ░███████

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
🟩 ide

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-ide-leyyo

The IDE experience: the Leyyo application of the topic: Leyyo on the `node:http` server, one entry point.

```sh
npm run build -w @leyyo/nest-vs-leyyo-ide-leyyo
npm start -w @leyyo/nest-vs-leyyo-ide-leyyo   # dist/main.js; PRJ_PORT, 7261 by default
```

| File (`src/`)                                   | What the editor is asked about                                                |
| ----------------------------------------------- | ----------------------------------------------------------------------------- |
| `bikes.controller.ts`                           | `POST /bikes/:bikeId/reservations`; `BikesService` by `@Inject(BikesService)` |
| `bikes.service.ts`                              | `reserve`; the price list by `@Inject(PRICE_LIST)`                            |
| `price-list.ts`, `static-price-list.ts`         | the interface, its token `token<PriceList>(FQN.of('PriceList'))`, the class   |
| `reserve-bike.ts`, `extra.ts`, `reservation.ts` | the DTOs, `@Fqn(FQN)`; `extras` is `@Field('velo.shop.Extra[]')`              |
| `shop.config.ts`                                | `SHOP_CURRENCY`                                                               |
| `main.ts`                                       | `container.provide<PriceList>(PRICE_LIST, { useClass: StaticPriceList })`     |

`reserve-bike.ts` imports `./extra.ts` twice: for the type, and to load the class its
`@Field` names by a string.

`@leyyo/cli-ts` and `@leyyo/cli` are development dependencies for the row of the tsserver plugin;
the tsconfig of this workspace does not name the plugin, the suite adds it to a copy.

The OpenAPI document is served at `/infra/openapi.json` with `API_DOC_IS_SERVED=true`.

The suite of the topic, `../suite`, asks a tsserver about it next to the other framework's
application; the results are in `../README.md`.
