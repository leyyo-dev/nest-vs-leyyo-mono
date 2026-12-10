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
░████████  ░███████  ░███████░████████
░██    ░██░██    ░██░██         ░██
░██    ░██░█████████ ░███████   ░██
░██    ░██░██              ░██  ░██
░██    ░██ ░███████  ░███████    ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

# @leyyo/nest-vs-leyyo-slow-client-nest

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 slow-client

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-slow-client-nest

A slow client: the NestJS application of the topic: NestJS 12 on the Express adapter, its
default (`dist/main.js`), and on the Fastify adapter (`dist/fastify.main.js`), each as the
documentation sets it up, and each with tightened time limits (`dist/tight.main.js`,
`dist/tight-fastify.main.js`).

```sh
npm run build -w @leyyo/nest-vs-leyyo-slow-client-nest
npm start -w @leyyo/nest-vs-leyyo-slow-client-nest   # dist/main.js; PORT, 7262 by default
```

| Route                | What it answers                                                             |
| -------------------- | --------------------------------------------------------------------------- |
| `GET /parts/top`     | three parts: the normal request of the scenarios                            |
| `GET /parts`         | the whole catalog, 100 000 parts, as one JSON answer of 11 MB               |
| `GET /parts/labeled` | the same catalog as class instances, `@Transform` on `sku` (lower case)     |
| `GET /parts/feed`    | the same catalog as a stream, one part per line, a `StreamableFile`         |
| `POST /orders`       | an order (`sku`, `quantity`, `note`), a JSON body                           |
| `GET /probe/server`  | the time limits of the `node:http` server, its connections, the memory used |

`dist/tight.main.js` sets `headersTimeout`, `requestTimeout` and `keepAliveTimeout` (2 s, 4 s,
1 s) by hand on `app.getHttpServer()`; `dist/tight-fastify.main.js` gives the same values to
`new FastifyAdapter({ requestTimeout, keepAliveTimeout, http: { headersTimeout } })`. Only when
the suite asks: `SHOP_SOCKET_IDLE=on` adds a socket timeout of 3 s (`server.setTimeout`,
`connectionTimeout` of Fastify), `SHOP_FAST_CHECK=on` makes Node.js check its time limits every
second.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
