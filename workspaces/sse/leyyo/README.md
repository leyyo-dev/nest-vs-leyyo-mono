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
🟩 sse

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-sse-leyyo

Server-sent events with a slow reader: the Leyyo application of the topic. Leyyo on the
`node:http` server; the stock feed is an `@EventStream` route whose handler is an async
generator.

```sh
npm run build -w @leyyo/nest-vs-leyyo-sse-leyyo
npm start -w @leyyo/nest-vs-leyyo-sse-leyyo   # dist/main.js; PRJ_PORT, 7261 by default
```

| Route                                                            | What it is                                                                                                 |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `GET /feed/ticks?run=&count=&bytes=&everyMs=`                    | a feed of its own for the reader; its wait takes `ctx.signal`                                              |
| `GET /feed/ticks-forgotten?run=&count=&bytes=&everyMs=`          | the same feed, the signal forgotten                                                                        |
| `GET /feed/shared?run=`                                          | the events of the one ticker every reader shares (`on` of `node:events`)                                   |
| `POST /ticker/bursts` `{ count, bytes, everyMs }`, `GET /ticker` | starts a burst of the ticker; how many events it made                                                      |
| `GET /runs/:run`                                                 | how many events the producer of a reader made and whether it was stopped                                   |
| `GET /probe/memory`                                              | the heap and the memory outside it (after a collection with `--expose-gc`), the RSS, the running producers |

`SERVER_EVENT_STREAM_WRITE_STALL_MS` is the time a reader of an event stream may take no bytes
before the server cuts it (5 seconds by default; the suite sets 3 seconds).
`SERVER_STREAM_WRITE_STALL_MS` is the same limit for every other stream (60 seconds by default);
the smaller of the two acts on an event stream.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
