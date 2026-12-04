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
░██ ░███████ ░██    ░██░██    ░██ ░███████         ░███████░███████  ░███████
░██░██    ░██░██    ░██░██    ░██░██    ░██░██████░██     ░██       ░██    ░██
░██░█████████░██    ░██░██    ░██░██    ░██        ░███████░███████ ░█████████
░██░██       ░██   ░███░██   ░███░██    ░██              ░██     ░██░██
░██ ░███████  ░█████░██ ░█████░██ ░███████         ░███████░███████  ░███████
                    ░██       ░██
              ░███████  ░███████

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
🟩 sse

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-sse-nest

Server-sent events with a slow reader: the NestJS application of the topic. NestJS 12 on Express
(`dist/main.js`) and on the Fastify adapter (`dist/fastify.main.js`); the stock feed is an
`@Sse()` route whose handler returns an observable, as the documentation writes it.

```sh
npm run build -w @leyyo/nest-vs-leyyo-sse-nest
npm start -w @leyyo/nest-vs-leyyo-sse-nest   # dist/main.js; PORT, 7262 by default
node dist/fastify.main.js                    # in this folder: the Fastify adapter
```

| Route                                                            | What it is                                                                                                 |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `GET /feed/ticks?run=&count=&bytes=&everyMs=`                    | a feed of its own for the reader: `interval(...).pipe(take, map, finalize)`                                |
| `GET /feed/ticks-tight?...`                                      | the same feed with `@Sse('ticks-tight', { maxPendingDataLength: 256 * 1024 })`                             |
| `GET /feed/ticks-forgotten?...`                                  | the same feed as `new Observable(...)` whose function returns no teardown                                  |
| `GET /feed/shared?run=`                                          | the events of the one ticker every reader shares (a `Subject`)                                             |
| `POST /ticker/bursts` `{ count, bytes, everyMs }`, `GET /ticker` | starts a burst of the ticker; how many events it made                                                      |
| `GET /runs/:run`                                                 | how many events the producer of a reader made and whether it was stopped                                   |
| `GET /probe/memory`                                              | the heap and the memory outside it (after a collection with `--expose-gc`), the RSS, the running producers |

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
