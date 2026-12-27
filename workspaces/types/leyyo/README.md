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
░████████░██    ░██░████████  ░███████  ░███████
   ░██   ░██    ░██░██    ░██░██    ░██░██
   ░██   ░██    ░██░██    ░██░█████████ ░███████
   ░██   ░██   ░███░███   ░██░██              ░██
    ░████ ░█████░██░██░█████  ░███████  ░███████
                ░██░██
          ░███████ ░██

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
🟩 types

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-types-leyyo

Generics and interfaces as DTOs: the Leyyo application of the topic: Leyyo on the `node:http`
server, the stock in memory.

```sh
npm run build -w @leyyo/nest-vs-leyyo-types-leyyo   # leyyo gen, tsc, the assets, the manifest
npm start -w @leyyo/nest-vs-leyyo-types-leyyo       # PORT, 8040 by default
```

| Route                 | What it shows                                                                                   |
| --------------------- | ----------------------------------------------------------------------------------------------- |
| `GET /bikes`          | `@Output('leyyo.http.HttpList<velo.shop.Bike>')`: the framework's generic list as an expression |
| `GET /customers`      | `@Output(generic(HttpList, CustomerDto))`: the same list with `generic()`                       |
| `POST /bikes/import`  | `@Input(generic(HttpList, BikeDto))`: the list as a body                                        |
| `POST /listings`      | no `@Input` / `@Output`: the interfaces of the signature, recorded by `leyyo gen`               |
| `/infra/openapi.json` | the OpenAPI document, served when `API_DOC_IS_SERVED=true`                                      |

`src/assets/leyyo/types.json` is written by `leyyo gen` (the first step of the build) and is
committed; `npx leyyo gen --check` fails while it is out of date.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
