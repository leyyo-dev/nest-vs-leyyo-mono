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
 ░███████  ░███████  ░███████ ░██░████░███████░████████░███████
░██       ░██    ░██░██    ░██░███   ░██    ░██  ░██  ░██
 ░███████ ░█████████░██       ░██    ░█████████  ░██   ░███████
       ░██░██       ░██    ░██░██    ░██         ░██         ░██
 ░███████  ░███████  ░███████ ░██     ░███████    ░████░███████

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
🟩 secrets

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-secrets-nest

Personal data and secrets: the NestJS application of the topic: NestJS 12 on Express, one entry point per row.

```sh
npm run build -w @leyyo/nest-vs-leyyo-secrets-nest
npm start -w @leyyo/nest-vs-leyyo-secrets-nest   # dist/pii.main.js; PORT, 7262 by default
STORE_DB_PASSWORD='Foobar123!!' STORE_API_KEY='Foobar123!!-key' node dist/env.main.js   # in this folder
```

| Entry point (`src/*.main.ts`) | What it has                                                                                                                                               |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pii`                         | `CustomerDto` with `email`, `phone` and `taxNo`; `POST /customers/*`, one route per place the record may show in; the default logger and exception filter |
| `pii-pino`                    | the same controller with nestjs-pino and its `LoggerErrorInterceptor`; `SHOP_LOG_REDACT` picks pino's `redact` paths: none, `first` (3) or `wide` (16)    |
| `env`                         | `@nestjs/config` with the namespace `store` and the `validate` function of the docs (`STORE_DB_PASSWORD`, `STORE_API_KEY`); the routes of the probes      |

The routes of `/probe` exist for the scenarios only: they answer the `STORE_*` keys of
`process.env` and of a child process, log the config, throw with the secrets in the body or the
params of an error, and `POST /probe/crash` ends the process on purpose. `env` stops at the start
without its two secrets.

The only secret value is `Foobar123!!`, a test value.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
