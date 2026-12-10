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
 ░███████ ░██ ░███████ ░██    ░██    ░██
░██       ░██░██    ░██░██    ░██    ░██
 ░███████ ░██░██    ░██ ░██  ░████  ░██
       ░██░██░██    ░██  ░██░██ ░██░██
 ░███████ ░██ ░███████    ░███   ░███

          ░██░██                      ░██
          ░██                         ░██
 ░███████ ░██░██ ░███████ ░████████░████████
░██    ░██░██░██░██    ░██░██    ░██  ░██
░██       ░██░██░█████████░██    ░██  ░██
░██    ░██░██░██░██       ░██    ░██  ░██
 ░███████ ░██░██ ░███████ ░██    ░██   ░████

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

# @leyyo/nest-vs-leyyo-slow-client-leyyo

🟩 leyyo
🟩 velo
🟩 slow-client

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-slow-client-leyyo

A slow client: the Leyyo application of the topic: Leyyo on the `node:http` server
(`@leyyo/server-node`), with the time limits Leyyo sets when the developer names none
(`dist/main.js`) and with the ones tightened in `.http(...)` (`dist/tight.main.js`).

```sh
npm run build -w @leyyo/nest-vs-leyyo-slow-client-leyyo
npm start -w @leyyo/nest-vs-leyyo-slow-client-leyyo   # dist/main.js; PRJ_PORT, 7261 by default
```

| Route                | What it answers                                                             |
| -------------------- | --------------------------------------------------------------------------- |
| `GET /parts/top`     | three parts: the normal request of the scenarios                            |
| `GET /parts`         | the whole catalog, 100 000 parts, as one JSON answer of 11 MB               |
| `GET /parts/labeled` | the same catalog through a DTO with a `response` pipe on `sku` (lower case) |
| `GET /parts/feed`    | the same catalog as a stream, one part per line (NDJSON)                    |
| `POST /orders`       | an order (`sku`, `quantity`, `note`), a JSON body                           |
| `GET /probe/server`  | the time limits of the `node:http` server, its connections, the memory used |

`dist/tight.main.js` sets `headersTimeoutMs: 2_000`, `requestTimeoutMs: 4_000`,
`keepAliveTimeoutMs: 1_000` and `streamWriteStallMs: 2_000`. Three more only when the suite
asks: `SHOP_FAST_CHECK=on` adds `timeoutCheckMs: 1_000` (the limits are looked at every second
instead of every 500 ms), `SHOP_SOCKET_IDLE=on` gives the server a socket timeout of 3 s, by
hand on `native`, and `SHOP_MAX_CONNECTIONS=on`, on `dist/main.js`, adds `maxConnections: 100`.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
