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

░██                 ░██░██       ░██
░██                    ░██       ░██
░████████ ░██    ░██░██░██ ░████████
░██    ░██░██    ░██░██░██░██    ░██
░██    ░██░██    ░██░██░██░██    ░██
░███   ░██░██   ░███░██░██░██   ░███
░██░█████  ░█████░██░██░██ ░█████░██

                                ░██
                                ░██
 ░███████  ░███████  ░███████░████████
░██    ░██░██    ░██░██         ░██
░██       ░██    ░██ ░███████   ░██
░██    ░██░██    ░██       ░██  ░██
 ░███████  ░███████  ░███████    ░████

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
🟩 build

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-build-cost-leyyo

The cost of building: the Leyyo application of the topic, Leyyo on the `node:http` server.

- `src/main.ts`, `src/shop/`, `src/namespace.ts`, `src/ping.controller.ts`: written by hand, the
  entry as `leyyo new` writes it.
- `src/areas/` and `src/areas.ts`: two feature areas (bikes, rentals) written by
  `../commands/generate.cjs --sample`, never by hand. Each area is a resource laid out as
  `leyyo generate resource` lays it out, split into a class per file: the contract
  (`<name>.api.ts` and its four DTOs), the controller that serves it and a service in memory.
  The suite checks that the files are what the generator writes (nvl-t967); the generator writes
  the same application at any size into `../.run-*` for the measurements.
- `npm run build` is the script of `leyyo new`: `leyyo gen`, `rimraf dist`, `tsc -p
tsconfig.build.json`, the assets, `leyyo-build manifest`. `src/leyyo.lazy.gen.ts` and
  `src/assets/leyyo/types.json` are written by `leyyo gen`.

```sh
npm run build -w @leyyo/nest-vs-leyyo-build-cost-leyyo
PRJ_PORT=7261 npm start -w @leyyo/nest-vs-leyyo-build-cost-leyyo
```

The method and the results are in `../README.md`.
