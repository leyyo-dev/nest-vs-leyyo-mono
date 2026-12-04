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
░████████ ░██    ░██░████████  ░████████
░██    ░██░██    ░██░██    ░██░██    ░██
░██    ░██░██    ░██░██    ░██░██    ░██
░██    ░██░██   ░███░██    ░██░██   ░███
░██    ░██ ░█████░██░██    ░██ ░█████░██
                                     ░██
                               ░███████

       ░██                                                 ░██
       ░██                                                 ░██
 ░████████ ░███████ ░██    ░██    ░██░████████  ░███████░████████░██░████░███████ ░██████  ░█████████████
░██    ░██░██    ░██░██    ░██    ░██░██    ░██░██         ░██   ░███   ░██    ░██     ░██ ░██   ░██   ░██
░██    ░██░██    ░██ ░██  ░████  ░██ ░██    ░██ ░███████   ░██   ░██    ░█████████░███████ ░██   ░██   ░██
░██   ░███░██    ░██  ░██░██ ░██░██  ░██    ░██       ░██  ░██   ░██    ░██      ░██   ░██ ░██   ░██   ░██
 ░█████░██ ░███████    ░███   ░███   ░██    ░██ ░███████    ░████░██     ░███████ ░█████░██░██   ░██   ░██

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

# @leyyo/nest-vs-leyyo-hung-downstream-nest

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 hung-downstream

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-hung-downstream-nest

A downstream service that hangs: the NestJS application of the topic: NestJS 12 on Express with
`HttpService` of `@nestjs/axios`. `dist/main.js` has what NestJS and its documentation give (the
`timeout` of axios, a retry written with rxjs); `dist/community.main.js` has axios-retry on the
axios instance of `HttpService` and the opossum circuit breaker.

```sh
npm run build -w @leyyo/nest-vs-leyyo-hung-downstream-nest
npm start -w @leyyo/nest-vs-leyyo-hung-downstream-nest   # dist/main.js; PORT, 7262 by default
```

| Entry            | Route                            | The call                                                             |
| ---------------- | -------------------------------- | -------------------------------------------------------------------- |
| `main`           | `GET /quotes/none/:sku`          | no time limit written                                                |
| `main`           | `GET /quotes/timeout/:sku`       | `{ timeout }` of axios                                               |
| `main`           | `GET /quotes/retry/:sku`         | `{ timeout }` and `retry({ count: 2, delay })` of rxjs               |
| `main`           | `POST /reservations/retry`       | the same retry on a `POST`                                           |
| `community.main` | `GET /quotes/retry-default/:sku` | `{ timeout }` and axios-retry as its README sets it up               |
| `community.main` | `GET /quotes/retry/:sku`         | axios-retry told to try a timeout again, each try with its own limit |
| `community.main` | `POST /reservations/retry`       | the same on a `POST`                                                 |
| `community.main` | `GET /quotes/breaker/:sku`       | opossum around that call; an open breaker answered as 503 by hand    |
| `community.main` | `GET /quotes/breaker-raw/:sku`   | the same breaker, its error left as it is                            |
| `community.main` | `GET /quotes/breaker-only/:sku`  | opossum with its own `timeout` around a call without one             |

`WAREHOUSE_BASE_URL`, `WAREHOUSE_TIMEOUT_MS`, `WAREHOUSE_RETRY_DELAY_MS` and `WAREHOUSE_OPEN_MS`
are read as on the Leyyo side.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
