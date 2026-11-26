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

          ░██                                         ░██
          ░██                                         ░██
 ░███████ ░████████  ░██████  ░██░████░███████  ░████████
░██       ░██    ░██      ░██ ░███   ░██    ░██░██    ░██
 ░███████ ░██    ░██ ░███████ ░██    ░█████████░██    ░██
       ░██░██    ░██░██   ░██ ░██    ░██       ░██   ░███
 ░███████ ░██    ░██ ░█████░██░██     ░███████  ░█████░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison

🟦 typescript

🟥 x-be-component
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-shared

What the topics share, so it is written once: an internal workspace, never published.

| Entry                    | What it holds                                                                                                                                 |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `.`                      | the Velo shop data (`ShopData`, `OrderBook`) both applications of a topic extend with their framework's `@Injectable()`                       |
| `./leyyo`                | the HTTP setup of a Leyyo application: the `node:http` server on `PRJ_HOST` and `PRJ_PORT`                                                    |
| `./leyyo/token-security` | the bearer tokens `customer-token` and `staff-token`, the caller's role is its name                                                           |
| `./nest`                 | `bootstrap(module)`: the documented NestJS setup, a global `ValidationPipe({ whitelist: true, transform: true })` and `enableShutdownHooks()` |
| `./testing`              | the process and HTTP helpers of the scenario suites (`ShopApps`, `ShopApp`, `until`, `runName`)                                               |

The topics build it before their applications (`npm run build` here, or the build of a suite).
Everything of Velo is made up; see
[Velo is made up](https://github.com/leyyo-dev/test-mono/blob/main/docs/velo.md).
