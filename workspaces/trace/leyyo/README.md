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
░████████░██░████░██████  ░███████  ░███████
   ░██   ░███         ░██░██    ░██░██    ░██
   ░██   ░██     ░███████░██       ░█████████
   ░██   ░██    ░██   ░██░██    ░██░██
    ░████░██     ░█████░██░███████  ░███████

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
🟩 trace

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-trace-leyyo

A 500 in production: the Leyyo application of the topic, on the `node:http` server, with the JSON
log that is its default.

```sh
npm run build -w @leyyo/nest-vs-leyyo-trace-leyyo
npm start -w @leyyo/nest-vs-leyyo-trace-leyyo   # dist/main.js; PRJ_PORT, 7261 by default
```

`OrdersController` hands a checkout to `OrderService`, which reserves the bike in `StockStore`.
The store opens a TCP connection to the stock server (`STOCK_HOST`, `STOCK_PORT`; 127.0.0.1 and
7263 by default) and wraps the failure of `node:net` as `StockUnavailableError`; the service wraps
that error. The four routes differ in how the service wraps it:

| Route (`POST /orders/:orderId/…`) | The service throws                                                    |
| --------------------------------- | --------------------------------------------------------------------- |
| `checkout`                        | `CheckoutFailedError.from(e, params)`: an error with no status        |
| `checkout-bare`                   | `new CheckoutFailedError(params)`: the cause forgotten                |
| `checkout-broken`                 | `CheckoutBrokenError.from(e, params)`, an `InternalServerError` (500) |
| `checkout-paused`                 | `CheckoutPausedError.from(e, params)`, a `ServiceUnavailableError`    |

`CheckoutDto` marks `email` (body) and `notify` (query) `@Pii()`. Nothing in the application is
written for the correlation id, the handler's name or the masking.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
