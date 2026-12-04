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

                                ░██                                       ░██
                                ░██                                       ░██
 ░███████  ░███████  ░███████░████████    ░████████  ░███████  ░███████░████████
░██    ░██░██    ░██░██         ░██░██████░██    ░██░██    ░██░██         ░██
░██       ░██    ░██ ░███████   ░██       ░██    ░██░█████████ ░███████   ░██
░██    ░██░██    ░██       ░██  ░██       ░██    ░██░██              ░██  ░██
 ░███████  ░███████  ░███████    ░████    ░██    ░██ ░███████  ░███████    ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 build

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-build-cost-nest

The cost of building: the NestJS application of the topic, NestJS 12 on Express, an ES module
project as `nest new` writes one (relative imports end in `.js`).

- `src/main.ts`, `src/ping.controller.ts`: written by hand; the global `ValidationPipe` of the
  documentation.
- `src/areas/` and `src/app.module.ts`: two feature areas (bikes, rentals) written by
  `../commands/generate.cjs --sample`, never by hand. Each area is what `nest generate resource`
  writes (module, controller, service, two DTOs, entity) with the handlers filled in and
  class-validator on the DTO. The suite checks that the files are what the generator writes
  (nvl-t967).
- `nest-cli.json` is the one of `nest new` (`deleteOutDir: true`); `tsconfig.build.json` carries
  the output options of `nest new` (`declaration`, `removeComments`, `incremental`, source maps).
- `npm run build` is `nest build` (tsc, the default builder); `npm run build:swc` is
  `nest build --builder swc`, `npm run build:swc:check` adds `--type-check`, as the SWC page of
  the NestJS documentation describes them. The two SWC scripts set `NODE_PATH=node_modules`: npm
  cannot hoist `@swc/cli` to the root of this monorepo (its optional peer wants chokidar 5, the
  root has 4), and the Nest CLI of the root loads it by name. A project of `nest new` needs no
  such thing.

```sh
npm run build -w @leyyo/nest-vs-leyyo-build-cost-nest
PORT=7262 npm start -w @leyyo/nest-vs-leyyo-build-cost-nest
```

The method and the results are in `../README.md`.
