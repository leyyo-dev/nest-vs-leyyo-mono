# Server-sent events with a slow reader

The stock feed of the Velo web shop is a stream of server-sent events. A reader keeps up, stops
reading while the server keeps producing, leaves, or comes with many others: does the server's
memory grow, is the producer stopped, and what does the developer write for it (nvl-65)? Each
side is one application, built with its own compiler settings and started from `dist/` as a real
process with `NODE_ENV=production` and the log level each framework has by default. The reader
is a client of the suite on `node:http` that can stop reading (the buffers of the connection
fill and stay full), read again and close its connection.

```sh
npm test -w @leyyo/nest-vs-leyyo-sse                 # the facts, about 35 seconds
node workspaces/sse/commands/measure.cjs             # the numbers, about 20 minutes, alone on the machine
```

It needs no container.

Tested (2026-12-04): Node.js 24.22.1, TypeScript 6.0.3, macOS (Darwin 24.2.0) over the loopback
interface; `@nestjs/core`, `@nestjs/common`, `@nestjs/platform-express` (Express 5.3.0) and
`@nestjs/platform-fastify` (Fastify 5.12.8) 12.6.3, rxjs 7.8.2, class-validator 0.15.1,
class-transformer 0.5.1; `@leyyo/core` 2.0.167, `@leyyo/server` 2.0.77 on `@leyyo/server-node`
2.0.22, `@leyyo/common-http` 2.0.67, `@leyyo/security` 2.0.33.

Neighbours: `workspaces/abort` measures a client that leaves a route that answers once (the
signal of the call, nvl-59) and left streams out; this topic is its stream half.
`workspaces/websocket` is the other push channel of the repository (who may connect, A21; the
root README has its row) and `workspaces/output-routes` what a route answers once; neither
measures a stream.

## What each side writes

| Part                        | Leyyo                                                                                                                                                                                                                                | NestJS                                                                                                                                                                       |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The route                   | `@Get('/ticks')` with `@EventStream({ id: 'seq', event: 'tick' })` of `@leyyo/common-http` and `@Output(TickDto)`; the handler is an `async *` method that yields the items ("Streams" of the `@leyyo/core` README, `@leyyo/server`) | `@Sse('ticks')`; the handler returns an `Observable<MessageEvent>`, `interval(...).pipe(map(...))` as the documentation (Techniques, Server-Sent Events) writes it           |
| Who sets the pace           | the reader: the server asks the generator for the next item only when the socket has room ("A streamed answer ... is written as the client takes it")                                                                                | the producer: an observable cannot be paused; events wait in memory, and past `maxPendingDataLength` characters (4M by default, an option of `@Sse()`) the reader is dropped |
| A reader that reads nothing | cut after `streamWriteStallMs` (60 seconds by default, `SERVER_STREAM_WRITE_STALL_MS`, `.http({ streamWriteStallMs })`)                                                                                                              | no time limit; the limit is the amount that waits                                                                                                                            |
| A reader that leaves        | the server calls `return()` of the generator; a wait inside it takes `ctx.signal` ("a source waiting on its own I/O should take the signal")                                                                                         | the server unsubscribes; `@SseSignal()` gives a signal for work before the observable exists                                                                                 |
| A source nobody can pause   | by hand: `on(emitter, 'tick', { signal })` of `node:events` inside the generator; the `@leyyo/pubsub` README has `pubsub.iterate` with `maxHeld` (not installed here, see "Not measured")                                            | `subject.asObservable()`                                                                                                                                                     |

Both applications have the same routes: `GET /feed/ticks?run=&count=&bytes=&everyMs=` (a feed of
its own per reader: `count` events with a text of `bytes` characters, one every `everyMs`),
`GET /feed/shared` (the events of one ticker that every reader shares, started with
`POST /ticker/bursts`), `GET /runs/:run` (how many events the producer of a reader made, and
whether it was stopped) and `GET /probe/memory` (the heap in use plus the memory outside it
after a collection, the resident set size, the running producers). Every event has a text of its
own, so an event that waits holds its own memory.

## What the suite asserts

Facts that do not depend on the clock of a busy machine: what arrives, whether the producer
waits, what is cut and logged, and memory against generous bounds. An event is 16 KiB unless the
row says otherwise. The Leyyo application of the suite runs with
`SERVER_STREAM_WRITE_STALL_MS=3000`, so the cut fits into a test; the default is 60 seconds.

| The reader                                                           | Leyyo                                                                                                                                                                                                      | NestJS (Express; the Fastify adapter the same, nvl-t949)                                                                                                                                                       |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| keeps up, 200 events                                                 | all 200 in order, each with `id:` and `event: tick`, `text/event-stream; charset=utf-8`; the answer ends with the feed (nvl-t935)                                                                          | all 200 in order, each with `id:` and `event: tick`, `text/event-stream`; the answer ends with the feed (nvl-t943)                                                                                             |
| stops reading a feed of 3000 events (48 MiB)                         | the producer waits: it made fewer than 750 events, is not stopped, and the process holds less than 8 MiB more (nvl-t936)                                                                                   | the producer goes on; once more than 4M characters wait, the reader is dropped with one warning, the producer unsubscribed and the waiting events released (nvl-t945)                                          |
| stops reading a feed of 220 events (3.6M characters, under 4M)       | the producer waits (the same as above)                                                                                                                                                                     | the producer runs to its end; the events wait in memory, still there 4 seconds later, no warning; all 220 arrive when the reader reads again (nvl-t944)                                                        |
| reads again after 0.7 seconds, 1500 events                           | all 1500 in order, none lost (nvl-t937)                                                                                                                                                                    | under the limit all arrive (nvl-t944); over it the reader was dropped and the rest of the feed is lost (nvl-t945)                                                                                              |
| reads nothing for good                                               | cut after `streamWriteStallMs` with one warning, the producer stopped, the connection destroyed (nvl-t938)                                                                                                 | under the limit: kept as long as the connection is open (asserted for 4 seconds, nvl-t944); over it: dropped (nvl-t945); `maxPendingDataLength: 256 * 1024` on the route drops it that much earlier (nvl-t950) |
| leaves, between two events and in a fast feed                        | the producer is stopped and makes nothing afterwards, with no log line, when its wait takes `ctx.signal` (nvl-t939)                                                                                        | the producer is stopped and makes nothing afterwards, with nothing written and no log line (nvl-t946)                                                                                                          |
| leaves, and the developer forgot something                           | the signal forgotten in the wait: the generator is left in its wait (8 seconds here), makes one more event for nobody and stops then; one `warn` line says so (nvl-t940)                                   | `new Observable(...)` without a teardown function: its timer makes all 1500 events for nobody, with no log line (nvl-t946)                                                                                     |
| 100 readers that keep up, 50 events of 1 KiB each                    | every reader gets its 50 events in order (nvl-t941)                                                                                                                                                        | every reader gets its 50 events in order (nvl-t947)                                                                                                                                                            |
| 40 readers that stop reading, 220 events each (under 4M)             | 40 producers wait; the process holds less than 24 MiB more; after the stall limit all 40 are cut and no producer runs (nvl-t941)                                                                           | all 40 producers run to their end; the process holds more than 40 MiB more, still 4 seconds later, no reader dropped; released when the readers leave (nvl-t947)                                               |
| stops reading a shared source: one ticker, 1500 events (24 MiB)      | `on()` of `node:events` queues what the reader did not take: the process held more than 8 MiB more at its peak, until the reader was cut at the stall limit; the reader that reads got all 1500 (nvl-t942) | dropped with one warning when 4M characters waited; the process held less than 16 MiB more at its peak; the reader that reads got all 1500 (nvl-t948)                                                          |
| the head of the answer of a quiet feed (first event after 4 seconds) | comes with the first event, not before (nvl-t939); a feed with nothing to send gets it with the keep-alive comment, 15 seconds by default                                                                  | comes before the first event (nvl-t946)                                                                                                                                                                        |

The two servers bound the memory of a stalled reader in different ways, and the difference
shows for a reader that is only slower than its feed:

- **Leyyo slows the producer down.** A generator that makes its own items (rows of a query, a
  file, a computed feed) is asked for the next one when the reader took the last, so nothing
  waits on the server and nothing is lost (nvl-t936, nvl-t937). The cost is time: a reader that
  takes no byte at all holds its producer and its connection for `streamWriteStallMs`.
- **NestJS lets the producer run and counts what waits.** Up to 4M characters per reader stay in
  memory with no time limit (nvl-t944, nvl-t947); past that the reader is dropped and what it
  did not get is lost (nvl-t945). An `EventSource` then connects again with `Last-Event-ID`; the
  handler has to read that header and continue from it, which the `interval` example of the
  documentation does not.
- **A source that cannot be paused** (a ticker, a broker subscription, an event bus) turns the
  Leyyo side into the NestJS problem without the NestJS limit: the generator waits, and the
  queue in front of it (`on()` of `node:events` here) grows until the stall limit cuts the
  reader (nvl-t942). NestJS bounds it at 4M characters out of the box (nvl-t948).

### What is logged

| Case                                 | Leyyo                                                                                                                                                                                             | NestJS                                                                                                                                                                                           |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| a feed read to its end               | `warn`, `leyyo.http.ReplyStream`: `a stream was not written to its end` (nvl-t935; finding 1)                                                                                                     | nothing (nvl-t943)                                                                                                                                                                               |
| a reader cut because it read nothing | `warn`, `leyyo.http.ReplyStream`: `a stream was stopped, its client read nothing` with `{"streamWriteStallMs":3000,"bufferedBytes":…}` (nvl-t938); the line is in the `app` context, not the call | `WARN [RouterResponseController] The client is not reading its events: 4201472 character(s) of events are queued for it, which exceeds the maximum allowed 4194304` (nvl-t945; the count varies) |
| a reader that left                   | nothing (nvl-t939)                                                                                                                                                                                | nothing (nvl-t946)                                                                                                                                                                               |
| a producer that did not stop         | `warn`, `FeedController`: `a stream source did not stop in time; the stream ended without it` with `{"graceMs":1000}`, in the context of the call with its route (nvl-t940)                       | nothing: the timer of an observable without a teardown runs on unseen (nvl-t946)                                                                                                                 |

Neither warning of a cut reader names the route or the reader (nvl-t938, nvl-t945).

## Code

Lines without blanks and comments.

| What                                      | Leyyo                                                                                                 | NestJS                                                                                                        |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| the feed route with its producer          | 16 lines in `feed.controller.ts`: 4 decorators and an `async *` method                                | 19 lines in `feed.controller.ts`: `@Sse('ticks')` and its method (4), the `interval` pipeline (13), 2 helpers |
| the query of the feed                     | 1 file, 11 lines (`feed-query.dto.ts`)                                                                | 1 file, 18 lines (`feed-query.dto.ts`)                                                                        |
| the type of an event                      | 1 file, 13 lines (`tick.dto.ts`, checked by `@Output`)                                                | 4 lines (an interface; nothing checks an event)                                                               |
| the producer waits for the reader         | 0 lines                                                                                               | not possible with an observable                                                                               |
| a stalled reader is cut                   | 0 lines; 1 env key to change the time                                                                 | 0 lines; 1 option of `@Sse()` to change the amount                                                            |
| the producer stops when the reader leaves | 1 argument in every wait of the generator, `{ signal: ctx.signal }`, and `ctx: HandlerContext`        | 0 lines with rxjs operators; a teardown function in a hand-made observable                                    |
| the shared feed route                     | 15 lines in `feed.controller.ts`, 5 in `ticker.ts` (`on(emitter, 'tick', { signal })` in a generator) | 13 lines in `feed.controller.ts`, 3 in `ticker.service.ts` (`asObservable()`)                                 |
| the application (all files of `src/`)     | 18 files, 309 lines                                                                                   | 12 files, 223 lines (with the Fastify entry point, the `ticks-tight` and `ticks-forgotten` routes)            |

## What silently breaks when the developer forgets

| Forgotten                                 | Leyyo                                                                                                                        | NestJS                                                                                                           |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| backpressure                              | nothing to forget for a generator that makes its items (nvl-t936)                                                            | nothing to write: the default limit holds (nvl-t945)                                                             |
| a bound on a source that cannot be paused | the queue in front of the generator grows until the stall limit, 60 seconds by default (nvl-t942); no warning before the cut | nothing to forget: 4M characters per reader (nvl-t948)                                                           |
| the signal in a wait of the generator     | the producer stays in its wait after the reader left, then stops; warned of (nvl-t940)                                       | no such form                                                                                                     |
| the teardown of a hand-made observable    | no such form                                                                                                                 | the producer runs to its end, or for good if it has none; no log line (nvl-t946)                                 |
| `Last-Event-ID` in the handler            | a reader cut at the stall limit starts the feed again from its beginning when it reconnects (not measured)                   | a reader dropped at the limit starts the feed again from its beginning when it reconnects (not measured)         |
| many stalled readers under the limit      | bounded by the buffers of the connections (nvl-t941)                                                                         | up to 4M characters each, with no time limit (nvl-t947); a tighter `maxPendingDataLength` is the knob (nvl-t950) |

## The numbers: `commands/measure.cjs`

```sh
npm run build -w @leyyo/nest-vs-leyyo-sse-leyyo -w @leyyo/nest-vs-leyyo-sse-nest
node workspaces/sse/commands/measure.cjs            # about 20 minutes; writes results/sse-<date>.json
node workspaces/sse/commands/measure.cjs --quick    # under a minute, to see that it works
node workspaces/sse/commands/measure.cjs --rows slow,shared --runs 3   # some rows, nothing written
```

Method: the command starts one application at a time (Leyyo, NestJS on Express, NestJS on
Fastify), a fresh process per row, with `NODE_ENV=production`, the default log level, the
default limits of both frameworks (`streamWriteStallMs` 60 seconds, `maxPendingDataLength` 4M)
and `--expose-gc`. It reads one short feed as a warm-up, then runs the row 5 times in that
process and prints the median with the smallest and the largest run. "Held" is `heapUsed` plus
`external` of the process after a forced collection, read from `/probe/memory`; "RSS" is the
resident set size `ps` reports, sampled every 100 ms; both are the growth over the value before
the row. The readers are `node:http` clients in the command's own process. The result file has
the Node.js version, the platform, the CPU model, the package versions, the parameters and every
run. It writes nothing else to the disk.

The rows: 200 readers that keep up (300 events of 1 KiB each, one every 20 ms); one reader that
stops reading a feed of 3000 events of 16 KiB (48 MiB), watched until the server cuts it (up to
75 seconds); 200 readers that stop reading a feed of 220 events of 16 KiB each (3.4 MiB per
reader, under the limit of `@Sse()`), read 5 seconds after the last event was made; a reader
that takes at most 64 KiB every 100 ms from a feed of 1000 events of 16 KiB made one every
millisecond; one ticker with a burst of 3000 events of 16 KiB, one reader that stops reading and
one that reads.

Nothing else should run on the machine meanwhile: no other suite of the repository (a suite
rebuilds `workspaces/shared`, which the NestJS application imports), no second copy of the
command. The time above is an estimate from the parameters (the rows that wait for Leyyo's cut
take 60 seconds per run); the `--quick` form took 49 seconds on a busy machine.

### Results

Not measured yet: `node workspaces/sse/commands/measure.cjs` has not run alone on the machine; the numbers come with that run. <!-- RESULTS-PENDING -->

### What the numbers do not say

- The loopback interface of one machine: the buffers of the kernel took about 1 MiB per
  connection here before a write waited. On another system, or with a proxy in between, that
  amount differs, and with it how many events a producer makes before it waits or its reader is
  dropped.
- No throughput and no latency of an event: the feeds are paced by a timer (one event every
  millisecond at most), not by what a server can write.
- "Held" is read after a forced collection; a process without `--expose-gc` holds garbage longer,
  and its RSS does not come back when the heap does.
- One event size for the stalled rows (16 KiB) and a text of one character repeated; the limit of
  NestJS counts characters, so events with multi-byte text hold more bytes per character.
- The reader is not a browser: no `EventSource`, no reconnect, no HTTP/2.

## Where NestJS is ahead or equal

- **Ahead: a source that cannot be paused is bounded out of the box.** A reader that stops
  reading a shared ticker is dropped once 4M characters wait for it (nvl-t948). On the Leyyo
  side the generator waits but the queue of `on()` in front of it does not: it held more than
  8 MiB of a 24 MiB burst until the stall limit cut the reader (nvl-t942), and with the default
  of 60 seconds it holds a minute of the feed. The bound is the developer's to write there.
- **Ahead: the head of the answer comes at once** (nvl-t946). Leyyo writes it with the first
  chunk: the first event, or the keep-alive comment after 15 seconds (nvl-t939), so an
  `EventSource` stays in `CONNECTING` and a proxy sees no byte until then.
- **Ahead: a finished feed logs nothing** (nvl-t943); Leyyo writes a `warn` line for every
  stream that ended normally (nvl-t935).
- **Ahead: a reader that leaves stops an operator pipeline with nothing written** (nvl-t946);
  Leyyo's generator has to take `ctx.signal` in its waits (nvl-t939), and one that does not is
  left in its wait (nvl-t940). The forgotten forms differ the other way: Leyyo's stops at the
  end of its wait and is warned of, the observable without a teardown runs on with no line
  (nvl-t946).
- **Ahead for a reader that reads nothing on a fast feed: it is dropped as soon as 4M characters
  wait** (nvl-t945), where Leyyo keeps the connection and the paused producer for
  `streamWriteStallMs` (nvl-t938). The same rule is behind for a reader that is only slow, or
  that pauses: it is dropped and loses the rest (nvl-t945), where Leyyo delivers every event at
  the reader's pace (nvl-t937).
- **Equal: readers that keep up** get every event in order with its id and name (nvl-t935,
  nvl-t943), one reader or 100 (nvl-t941, nvl-t947).
- **Equal: one warning per cut reader, and neither names the route** (nvl-t938, nvl-t945).
- **Equal on the adapters**: the Fastify adapter gave the same result as Express in every row
  measured on it (nvl-t949), so it has no column of its own in the suite's table; the command
  measures it as its own row.

## Findings on the Leyyo side

1. **A stream that was written to its end is logged as one that was not** (nvl-t935). Every
   feed that ended normally wrote
   `{"level":"warn","logger":"leyyo.http.ReplyStream","message":"a stream was not written to its end",...}`
   with no error in the line. Read from `@leyyo/server` 2.0.77 (`dist/server/stream.js`,
   `pipeStream`): the callback of `pipeline` logs when its argument `!== null`, and Node.js
   24.22.1 calls it with `undefined` on success.
2. **The head of an event stream is written with its first chunk** (nvl-t939). A feed whose
   first event came after 4 seconds answered its status and headers after 4 seconds; one with
   nothing to send answers them with the `: keep-alive` comment, after 15 seconds (seen in
   nvl-t940, where the suite waits for it). NestJS answers them at once (nvl-t946). Setting
   `retryMs` on `@EventStream` should bring the head at once (a `retry:` line is the first
   chunk); read from the code, not run.
3. **A producer that is still in its wait when the keep-alive comes is warned of twice**
   (nvl-t940): `a stream source did not stop in time; the stream ended without it` one second
   after the reader left and again about 15 seconds later, for the same call (the same
   `contextId`); the second line carries `"error.type":"leyyo.http.ClientGoneError"`, the first
   does not. A producer whose wait ended before that is warned of once (nvl-t940).
4. **A source that cannot be paused is not bounded by the server** (nvl-t942). As documented
   (the server stops asking; the README of `@leyyo/pubsub` gives `iterate` its `maxHeld`), but a
   team that bridges an emitter with `on()` gets no bound and no warning until the stall limit.
5. **The warning of a cut reader is in the `app` context** (nvl-t938): it has the stall limit
   and the buffered bytes, but neither the route nor the correlation id of the call.
6. Lint, not behaviour: the `async *` handler of the README's example needs a JSDoc
   `@yields {Tick} …` with the type in braces to pass the repository's lint
   (`jsdoc/require-yields`, `jsdoc/require-yields-type`).

## Not measured

- **A reader slower than its feed, in the suite.** The command measures it (the row "A reader
  slower than its feed"); one run of that row by hand on the busy machine gave what the rows
  above imply (Leyyo delivered all 1000 events at the reader's pace, NestJS dropped the reader),
  but no test asserts it.
- **`pubsub.iterate` of `@leyyo/pubsub` with `maxHeld`**, the bounded queue Leyyo documents for
  a source that cannot be paused: the package is not installed in this repository.
- **Reconnecting with `Last-Event-ID`** after a cut, on both sides, and a browser's
  `EventSource`.
- **`@SseSignal()`** of NestJS 12 and work done before the observable exists.
- **Leyyo's other providers** (`@leyyo/server-express`, `@leyyo/server-fastify`,
  `@leyyo/server-fetch`); only `@leyyo/server-node` ran.
- **HTTP/2, TLS, compression and a proxy in between** (nginx buffers an event stream unless told
  otherwise, and hides a stalled reader from both servers).
- **CPU time** of the server per event, and throughput.
- **Linux**: the kernel buffers and the RSS behave differently there.
- Timings: the machine was busy; the suite asserts what waited, what was cut and what was held
  against bounds, not how fast.
