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
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 sse

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-sse

Server-sent events with a slow reader, NestJS next to Leyyo: the suite builds both applications,
starts them as processes with `--expose-gc`, reads their event streams with a client that can
stop reading, read again and leave (`test/readers.ts`, `node:http`), and asserts what each
server did: whether the producer waited, what the process held, when the reader was cut and
what a reader that left leaves behind.

```sh
npm test -w @leyyo/nest-vs-leyyo-sse
```

Test ids nvl-t935 to nvl-t950, nvl-t989 (the push route of the Leyyo application with
`SERVER_EVENT_STREAM_MAX_QUEUED_BYTES=0`, `test/leyyo-queue-off.test.ts`) and nvl-t990 (a slow
push source). The warnings of a cut reader are matched whole by the helpers of
`test/readers.ts`: `stallLine` (a pulled route: the limit, `eventSource` `pull`, and its hint on
the first such line of each route, none on the later ones of the route, since `@leyyo/server`
2.0.98),
`pushStallLine` (a push route: `queuedBytes`, `eventSource` `push`, no hint), `queueOffStallLine`
(a push route with the queue off: `eventSource` `push`, its hint) and `behindLine`; the hints
are the texts of `@leyyo/server` 2.0.92 (`PULL_HINT`, `QUEUE_OFF_HINT`). The results are in
`../README.md`; the numbers come from `../commands/measure.cjs`.
