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

░██                                               ░██░██
░██                                               ░██
░██ ░███████ ░██    ░██░██    ░██ ░███████        ░██░██░██    ░██ ░███████
░██░██    ░██░██    ░██░██    ░██░██    ░██░██████░██░██░██    ░██░██    ░██
░██░█████████░██    ░██░██    ░██░██    ░██       ░██░██ ░██  ░██ ░█████████
░██░██       ░██   ░███░██   ░███░██    ░██       ░██░██  ░██░██  ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████        ░██░██   ░███    ░███████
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
🟩 live

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-live-nest

Changes while running: the NestJS application of the topic: NestJS 12 on Express with
`@nestjs/config`, nestjs-i18n and, in one variant, nestjs-pino.

```sh
npm run build -w @leyyo/nest-vs-leyyo-live-nest
npm start -w @leyyo/nest-vs-leyyo-live-nest   # dist/main.js; PORT, 7262 by default
```

| Entry point (`src/*main.ts`) | What it adds to the shop                                                          |
| ---------------------------- | --------------------------------------------------------------------------------- |
| `main`                       | `POST /admin/log-levels`: `Logger.overrideLogger(levels)`                         |
| `per-context.main`           | a hand-written logger with a level per context, `POST /admin/log-levels/:context` |
| `pino.main`                  | nestjs-pino, `POST /admin/pino-level`: `PinoLogger.root.level`                    |

`ENV_FILE` names the env file of `@nestjs/config`, `I18N_PATH` the folder nestjs-i18n watches.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
