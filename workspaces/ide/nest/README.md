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
🟩 ide

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-ide-nest

The IDE experience: the NestJS application of the topic: NestJS 12 on Express, in the setup its documentation gives, one entry point.

```sh
npm run build -w @leyyo/nest-vs-leyyo-ide-nest
npm start -w @leyyo/nest-vs-leyyo-ide-nest   # dist/main.js; PORT, 7262 by default
```

| File (`src/`)                                               | What the editor is asked about                                                      |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `bikes.controller.ts`                                       | `POST /bikes/:bikeId/reservations`; `BikesService` by its class, in the constructor |
| `bikes.service.ts`                                          | `reserve`; the price list by `@Inject('PRICE_LIST')`; `'shop.currency'`             |
| `price-list.ts`, `static-price-list.ts`                     | the interface and the class                                                         |
| `reserve-bike.dto.ts`, `extra.dto.ts`, `reservation.dto.ts` | the DTOs of class-validator and `@nestjs/swagger`                                   |
| `shop.config.ts`                                            | `registerAs('shop', ...)`, `SHOP_CURRENCY`                                          |
| `app.module.ts`                                             | `{ provide: 'PRICE_LIST', useClass: StaticPriceList }`                              |

The OpenAPI document is served at `/docs-json`.

The suite of the topic, `../suite`, asks a tsserver about it next to the other framework's
application; the results are in `../README.md`.
