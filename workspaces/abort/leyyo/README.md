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

          ░██                            ░██
          ░██                            ░██
 ░██████  ░████████  ░███████ ░██░████░████████
      ░██ ░██    ░██░██    ░██░███       ░██
 ░███████ ░██    ░██░██    ░██░██        ░██
░██   ░██ ░███   ░██░██    ░██░██        ░██
 ░█████░██░██░█████  ░███████ ░██         ░████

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
🟩 abort

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-abort-leyyo

The client leaves mid-request: the Leyyo application of the topic: Leyyo on the `node:http`
server, the warehouse called through `HttpClient` of `@leyyo/http` on the fetch provider.

```sh
npm run build -w @leyyo/nest-vs-leyyo-abort-leyyo
npm start -w @leyyo/nest-vs-leyyo-abort-leyyo   # dist/main.js; PRJ_PORT, 7261 by default
```

| Route                                  | What it does                                                                           |
| -------------------------------------- | -------------------------------------------------------------------------------------- |
| `GET /quotes/:run/warehouse`           | asks the warehouse with `{ signal: ctx.signal }`                                       |
| `GET /quotes/:run/warehouse-forgotten` | asks the warehouse and writes no signal: the client takes the call's                   |
| `GET /quotes/:run/warehouse-detached`  | asks the warehouse with a signal of its own that never aborts                          |
| `GET`, `POST /quotes/:run/steps`       | counts in 12 steps and checks `ctx.signal` before each                                 |
| `GET /quotes/:run/steps-forgotten`     | counts in 12 steps without the signal                                                  |
| `GET /deadline/:run/...`               | `warehouse`, `warehouse-forgotten`, `warehouse-detached`, `steps` with `@Timeout(300)` |
| `GET /runs/:run`                       | how far the step work of a run came                                                    |

`WAREHOUSE_BASE_URL` is the address of the warehouse service; the suite starts one.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
