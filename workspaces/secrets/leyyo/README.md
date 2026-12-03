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
🟩 secrets

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-secrets-leyyo

Personal data and secrets: the Leyyo application of the topic: Leyyo on the `node:http` server, one entry point per part.

```sh
npm run build -w @leyyo/nest-vs-leyyo-secrets-leyyo
npm start -w @leyyo/nest-vs-leyyo-secrets-leyyo   # dist/pii.main.js; PRJ_PORT, 7261 by default
STORE_DB_PASSWORD='Foobar123!!' STORE_API_KEY='Foobar123!!-key' node dist/env.main.js   # in this folder
```

| Entry point (`src/*.main.ts`) | What it has                                                                                                                              |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `pii`                         | `CustomerDto` with `@Pii()` on `email`, `phone` and `taxNo`; `POST /customers/*`, one route per place the record may show in             |
| `env`                         | `StoreConfig` with `@Secret()` on `dbPassword` and `apiKey` (`STORE_DB_PASSWORD`, `STORE_API_KEY`); the routes of the probes, `/probe/*` |

The routes of `/probe` exist for the scenarios only: they answer the `STORE_*` keys of
`process.env` and of a child process, log the config, throw with the secrets in the params of an
error, and `POST /probe/crash` ends the process on purpose. `env` stops at the start without its
two secrets.

The only secret value is `Foobar123!!`, a test value.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
