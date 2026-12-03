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

                  ░██                                                    ░██
                  ░██                                                    ░██
░██░████░██    ░██░██ ░███████  ░███████ ░████████  ░███████  ░███████░████████
░███    ░██    ░██░██░██    ░██░██░██████░██    ░██░██    ░██░██         ░██
░██     ░██    ░██░██░█████████ ░███████ ░██    ░██░█████████ ░███████   ░██
░██     ░██   ░███░██░██              ░██░██    ░██░██              ░██  ░██
░██      ░█████░██░██ ░███████  ░███████ ░██    ░██ ░███████  ░███████    ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 rules
🟩 crud

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-rules-nest

Rules (parametric bases): the NestJS application of the topic: NestJS 12 on Express, in the setup its documentation gives, three entities on one hand-written mixin (`src/mixin/crud.controller.ts`) and on the community CRUD packages, one entry point per variant.

```sh
npm run build -w @leyyo/nest-vs-leyyo-rules-nest
npm start -w @leyyo/nest-vs-leyyo-rules-nest   # dist/main.js; PORT, 7262 by default
node dist/dataui.main.js                       # in this folder: any other variant
```

| Entry point (`src/*.main.ts`) | What it is                                                                                      |
| ----------------------------- | ----------------------------------------------------------------------------------------------- |
| `main`                        | bikes, customers and rentals on `CrudController({ ... })`                                       |
| `naive`                       | the mixin as first written: bodies typed by type parameters, which nothing checks               |
| `kept`                        | rentals without their delete route, customers with `create` overridden and its decorators again |
| `kept-plain`                  | customers with `create` overridden as plain TypeScript: the route is gone                       |
| `stacked`                     | bikes on `CountedController(CrudController({ ... }), 'bike')`                                   |
| `patch-keys`                  | what a handler gets for a partial `PATCH` body                                                  |
| `openapi`                     | `main` with `@nestjs/swagger` (`/docs-json`), no `@Api...` decorator                            |
| `nestjsx`                     | the three entities on `@nestjsx/crud` 5.0.0-alpha.3 (unmaintained); its `:id` routes answer 500 |
| `dataui`, `dataui.kept`       | the three entities on `@dataui/crud` 5.3.4; rentals without their delete route                  |

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
