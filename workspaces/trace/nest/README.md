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
🟩 trace

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-trace-nest

A 500 in production: the NestJS application of the topic, on Express, one entry point per logger.

```sh
npm run build -w @leyyo/nest-vs-leyyo-trace-nest
npm start -w @leyyo/nest-vs-leyyo-trace-nest   # dist/main.js; PORT, 7262 by default
```

| Entry point (`src/*.main.ts`) | What it has                                                                                                                                                                 |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `main`                        | the default logger and the default exception filter; `SHOP_LOG_JSON=true` sets `ConsoleLogger({ json: true })`, the JSON output of the "Logger" page of the docs            |
| `pino`                        | nestjs-pino as its README sets it up (`app.useLogger`, `LoggerErrorInterceptor`); `SHOP_PINO=tuned` adds `genReqId` (the caller's `Correlation-Id`) and four `redact` paths |
| `cls`                         | the JSON logger, nestjs-cls for the id of the call, `HandlerInterceptor` and `TraceFilter` of the application (`src/cls/`)                                                  |

`OrdersController` hands a checkout to `OrderService`, which reserves the bike in `StockStore`.
The store opens a TCP connection to the stock server (`STOCK_HOST`, `STOCK_PORT`; 127.0.0.1 and
7263 by default) and wraps the failure of `node:net` as `StockUnavailableError` with `{ cause }`;
the service wraps that error. The four routes differ in how the service wraps it:

| Route (`POST /orders/:orderId/…`) | The service throws                                              |
| --------------------------------- | --------------------------------------------------------------- |
| `checkout`                        | `new CheckoutFailedError(params, { cause })`: no HTTP exception |
| `checkout-bare`                   | `new CheckoutFailedError(params)`: the cause forgotten          |
| `checkout-broken`                 | `new InternalServerErrorException(message, { cause })`          |
| `checkout-paused`                 | `new ServiceUnavailableException(message, { cause })`           |

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
