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

# @leyyo/nest-vs-leyyo-hung-downstream-leyyo

🟩 leyyo
🟩 velo
🟩 hung-downstream

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-hung-downstream-leyyo

A downstream service that hangs: the Leyyo application of the topic: Leyyo on the `node:http`
server, the warehouse called through four `HttpClient`s of `@leyyo/http` on the fetch provider,
each with one more protection (`timeoutMs`, `retry`, `circuit`).

```sh
npm run build -w @leyyo/nest-vs-leyyo-hung-downstream-leyyo
npm start -w @leyyo/nest-vs-leyyo-hung-downstream-leyyo   # dist/main.js; PRJ_PORT, 7261 by default
```

| Route                             | The client                                             |
| --------------------------------- | ------------------------------------------------------ |
| `GET /quotes/none/:sku`           | no time limit written                                  |
| `GET /quotes/timeout/:sku`        | `timeoutMs`                                            |
| `GET /quotes/retry/:sku`          | `timeoutMs` and `retry: { times: 2 }`                  |
| `GET /quotes/breaker/:sku`        | `timeoutMs`, `retry` and `circuit`                     |
| `POST /reservations/retry`        | the client with `retry`; a `POST`                      |
| `POST /reservations/retry-unsafe` | the same with `{ retry: { times: 2 } }` on the request |

`WAREHOUSE_BASE_URL` is the address of the warehouse service, `WAREHOUSE_TIMEOUT_MS` the time
limit of a try (2000), `WAREHOUSE_RETRY_DELAY_MS` the first wait of the retry (200),
`WAREHOUSE_OPEN_MS` how long the circuit stays open (10 000); the suite starts a warehouse.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
