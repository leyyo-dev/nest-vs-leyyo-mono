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
| `GET /feed/shared?run=`                                          | the events of the one ticker every reader shares (`on` of `node:events`), a route with `source: 'push'`    |
| `POST /ticker/bursts` `{ count, bytes, everyMs }`, `GET /ticker` | starts a burst of the ticker; how many events it made                                                      |
| `GET /runs/:run`                                                 | how many events the producer of a reader made and whether it was stopped                                   |
| `GET /probe/memory`                                              | the heap and the memory outside it (after a collection with `--expose-gc`), the RSS, the running producers |

`SERVER_EVENT_STREAM_WRITE_STALL_MS` is the time a reader of an event stream may take no bytes
before the server cuts it (5 seconds by default; the suite sets 3 seconds).
`SERVER_STREAM_WRITE_STALL_MS` is the same limit for every other stream (60 seconds by default);
the smaller of the two acts on an event stream.
The feeds of a reader's own (`/feed/ticks`, `/feed/ticks-forgotten`) are pulled, the default of
`@EventStream`: the server asks the generator for the next event only when the socket has room,
so the producer waits for its reader. `/feed/shared` says `@EventStream({ source: 'push' })`,
because nobody can pause its source, the ticker every reader shares: the server reads its events
ahead into a queue while the reader's socket is full, and cuts a reader too far behind.
`SERVER_EVENT_STREAM_MAX_QUEUED_BYTES` is how many bytes may wait in that queue for a reader of
a push route before the server cuts it (1 MiB by default, `@leyyo/server` 2.0.90); `0` turns the
queue off, so the events pile up inside the handler until the stall limit (the suite starts an
application that way for nvl-t989). The warning of a reader cut at the stall limit names the
source of its stream since `@leyyo/server` 2.0.92 (`"eventSource":"pull"` or `"push"`) and has a
hint where the server cannot see what waits: on a pulled stream that a handler that keeps
events of its own belongs in `source: 'push'` (once per route since 2.0.98, on the first such
warning of the route), on a push stream with the queue off that
`SERVER_EVENT_STREAM_MAX_QUEUED_BYTES` bounds it.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
