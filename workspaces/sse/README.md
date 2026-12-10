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
node workspaces/sse/commands/measure.cjs             # the numbers, about 9 minutes, alone on the machine
```

It needs no container.

Tested (2026-12-10): Node.js 24.22.1, TypeScript 6.0.3, macOS (Darwin 24.2.0, arm64, Apple M3
Max) over the loopback interface; `@nestjs/core`, `@nestjs/common`, `@nestjs/platform-express`
(Express 5.3.0) and `@nestjs/platform-fastify` (Fastify 5.12.8) 12.6.3, rxjs 7.8.2,
class-validator 0.15.1, class-transformer 0.5.1; `@leyyo/core` 2.0.175, `@leyyo/server` 2.0.86 on
`@leyyo/server-node` 2.0.25, `@leyyo/common-http` 2.0.67, `@leyyo/security` 2.0.34.

Neighbours: `workspaces/abort` measures a client that leaves a route that answers once (the
signal of the call, nvl-59) and left streams out; this topic is its stream half.
`workspaces/websocket` is the other push channel of the repository (who may connect, A21; the
root README has its row) and `workspaces/output-routes` what a route answers once; neither
measures a stream.

## What each side writes

| Part                        | Leyyo                                                                                                                                                                                                                                     | NestJS                                                                                                                                                                       |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The route                   | `@Get('/ticks')` with `@EventStream({ id: 'seq', event: 'tick' })` of `@leyyo/common-http` and `@Output(TickDto)`; the handler is an `async *` method that yields the items ("Streams" of the `@leyyo/core` README, `@leyyo/server`)      | `@Sse('ticks')`; the handler returns an `Observable<MessageEvent>`, `interval(...).pipe(map(...))` as the documentation (Techniques, Server-Sent Events) writes it           |
| Who sets the pace           | the reader: the server asks the generator for the next item only when the socket has room ("A streamed answer ... is written as the client takes it")                                                                                     | the producer: an observable cannot be paused; events wait in memory, and past `maxPendingDataLength` characters (4M by default, an option of `@Sse()`) the reader is dropped |
| A reader that reads nothing | cut after `eventStreamWriteStallMs` (5 seconds by default, `SERVER_EVENT_STREAM_WRITE_STALL_MS`, `.http({ eventStreamWriteStallMs })`); `streamWriteStallMs` (60 seconds) is the limit of every other stream, the smaller of the two acts | no time limit; the limit is the amount that waits                                                                                                                            |
| A reader that leaves        | the server calls `return()` of the generator; a wait inside it takes `ctx.signal` ("a source waiting on its own I/O should take the signal")                                                                                              | the server unsubscribes; `@SseSignal()` gives a signal for work before the observable exists                                                                                 |
| A source nobody can pause   | by hand: `on(emitter, 'tick', { signal })` of `node:events` inside the generator; the `@leyyo/pubsub` README has `pubsub.iterate` with `maxHeld` (not installed here, see "Not measured")                                                 | `subject.asObservable()`                                                                                                                                                     |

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
`SERVER_EVENT_STREAM_WRITE_STALL_MS=3000`, so its cut comes before the 4 seconds the NestJS
scenarios keep a stalled reader; the default is 5 seconds, which nvl-t938 asserts on an
application started with no limit set.

| The reader                                                           | Leyyo                                                                                                                                                                                                      | NestJS (Express; the Fastify adapter the same, nvl-t949)                                                                                                                                                       |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| keeps up, 200 events                                                 | all 200 in order, each with `id:` and `event: tick`, `text/event-stream; charset=utf-8`; the answer ends with the feed (nvl-t935)                                                                          | all 200 in order, each with `id:` and `event: tick`, `text/event-stream`; the answer ends with the feed (nvl-t943)                                                                                             |
| stops reading a feed of 3000 events (46.9 MiB)                       | the producer waits: it made fewer than 750 events, is not stopped, and the process holds less than 8 MiB more (nvl-t936)                                                                                   | the producer goes on; once more than 4M characters wait, the reader is dropped with one warning, the producer unsubscribed and the waiting events released (nvl-t945)                                          |
| stops reading a feed of 220 events (3.6M characters, under 4M)       | the producer waits (the same as above)                                                                                                                                                                     | the producer runs to its end; the events wait in memory, still there 4 seconds later, no warning; all 220 arrive when the reader reads again (nvl-t944)                                                        |
| reads again after 0.7 seconds, 1500 events                           | all 1500 in order, none lost (nvl-t937)                                                                                                                                                                    | under the limit all arrive (nvl-t944); over it the reader was dropped and the rest of the feed is lost (nvl-t945)                                                                                              |
| reads nothing for good                                               | cut after `eventStreamWriteStallMs` (not before 3 seconds as set here, not before 5 seconds with nothing set) with one warning, the producer stopped, the connection destroyed (nvl-t938)                  | under the limit: kept as long as the connection is open (asserted for 4 seconds, nvl-t944); over it: dropped (nvl-t945); `maxPendingDataLength: 256 * 1024` on the route drops it that much earlier (nvl-t950) |
| leaves, between two events and in a fast feed                        | the producer is stopped and makes nothing afterwards, with no line in the process output, when its wait takes `ctx.signal` (nvl-t939)                                                                      | the producer is stopped and makes nothing afterwards, with nothing written and no log line (nvl-t946)                                                                                                          |
| leaves, and the developer forgot something                           | the signal forgotten in the wait: the generator is left in its wait (8 seconds here), makes one more event for nobody and stops then; one `warn` line says so (nvl-t940)                                   | `new Observable(...)` without a teardown function: its timer makes all 1500 events for nobody, with no log line (nvl-t946)                                                                                     |
| 100 readers that keep up, 50 events of 1 KiB each                    | every reader gets its 50 events in order (nvl-t941)                                                                                                                                                        | every reader gets its 50 events in order (nvl-t947)                                                                                                                                                            |
| 40 readers that stop reading, 220 events each (under 4M)             | 40 producers wait; the process holds less than 24 MiB more; after the stall limit all 40 are cut and no producer runs (nvl-t941)                                                                           | all 40 producers run to their end; the process holds more than 40 MiB more, still 4 seconds later, no reader dropped; released when the readers leave (nvl-t947)                                               |
| stops reading a shared source: one ticker, 1500 events (23.4 MiB)    | `on()` of `node:events` queues what the reader did not take: the process held more than 8 MiB more at its peak, until the reader was cut at the stall limit; the reader that reads got all 1500 (nvl-t942) | dropped with one warning when 4M characters waited; the process held less than 16 MiB more at its peak; the reader that reads got all 1500 (nvl-t948)                                                          |
| the head of the answer of a quiet feed (first event after 4 seconds) | comes with the first event, not before (nvl-t939); a feed with nothing to send gets it with the keep-alive comment, 15 seconds by default                                                                  | comes before the first event (nvl-t946)                                                                                                                                                                        |

The two servers bound the memory of a stalled reader in different ways, and the difference
shows for a reader that is only slower than its feed:

- **Leyyo slows the producer down.** A generator that makes its own items (rows of a query, a
  file, a computed feed) is asked for the next one when the reader took the last, so nothing
  waits on the server and nothing is lost (nvl-t936, nvl-t937). The cost is time: a reader that
  takes no byte at all holds its producer and its connection for `eventStreamWriteStallMs`
  (5 seconds by default, nvl-t938).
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

| Case                                 | Leyyo                                                                                                                                                                                                                                                                                                                    | NestJS                                                                                                                                                                                           |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| a feed read to its end               | nothing, on stdout or stderr (nvl-t935; fixed in `@leyyo/server` 2.0.79: was a `warn` line, `a stream was not written to its end`; fixed in 2.0.80: was a `MaxListenersExceededWarning` of Node.js on stderr for every stream answer, finding 1)                                                                         | nothing (nvl-t943)                                                                                                                                                                               |
| a reader cut because it read nothing | `warn`, `leyyo.http.ReplyStream`: `a stream was stopped, its client read nothing` with `{"eventStreamWriteStallMs":3000,"bufferedBytes":…}` (the limit that acted, by its name, since `@leyyo/server` 2.0.80; finding 5), in the context of the call with its correlation id and `"http.route":"/feed/ticks"` (nvl-t938) | `WARN [RouterResponseController] The client is not reading its events: 4201472 character(s) of events are queued for it, which exceeds the maximum allowed 4194304` (nvl-t945; the count varies) |
| a reader that left                   | nothing, on stdout or stderr (nvl-t939)                                                                                                                                                                                                                                                                                  | nothing (nvl-t946)                                                                                                                                                                               |
| a producer that did not stop         | `warn`, `FeedController`: `a stream source did not stop in time; the stream ended without it` with `{"graceMs":1000}`, in the context of the call with its route (nvl-t940)                                                                                                                                              | nothing: the timer of an observable without a teardown runs on unseen (nvl-t946)                                                                                                                 |

Leyyo's warning of a cut reader names the route and the correlation id of its call since
`@leyyo/server` 2.0.79 and the limit that cut it (`eventStreamWriteStallMs` with its value) since
2.0.80 (nvl-t938); the NestJS one names neither the route nor a correlation id, and says the
amount that waited and its limit (nvl-t945).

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

| Forgotten                                 | Leyyo                                                                                                                       | NestJS                                                                                                           |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| backpressure                              | nothing to forget for a generator that makes its items (nvl-t936)                                                           | nothing to write: the default limit holds (nvl-t945)                                                             |
| a bound on a source that cannot be paused | the queue in front of the generator grows until the stall limit, 5 seconds by default (nvl-t942); no warning before the cut | nothing to forget: 4M characters per reader (nvl-t948)                                                           |
| the signal in a wait of the generator     | the producer stays in its wait after the reader left, then stops; warned of (nvl-t940)                                      | no such form                                                                                                     |
| the teardown of a hand-made observable    | no such form                                                                                                                | the producer runs to its end, or for good if it has none; no log line (nvl-t946)                                 |
| `Last-Event-ID` in the handler            | a reader cut at the stall limit starts the feed again from its beginning when it reconnects (not measured)                  | a reader dropped at the limit starts the feed again from its beginning when it reconnects (not measured)         |
| many stalled readers under the limit      | bounded by the buffers of the connections (nvl-t941)                                                                        | up to 4M characters each, with no time limit (nvl-t947); a tighter `maxPendingDataLength` is the knob (nvl-t950) |

## The numbers: `commands/measure.cjs`

```sh
npm run build -w @leyyo/nest-vs-leyyo-sse-leyyo -w @leyyo/nest-vs-leyyo-sse-nest
node workspaces/sse/commands/measure.cjs            # about 9 minutes; writes results/sse-<date>.json
node workspaces/sse/commands/measure.cjs --quick    # under a minute, to see that it works
node workspaces/sse/commands/measure.cjs --rows slow,shared --runs 3   # some rows, nothing written
```

Method: the command starts one application at a time (Leyyo, NestJS on Express, NestJS on
Fastify), a fresh process per row, with `NODE_ENV=production`, the default log level, the
default limits of both frameworks (`eventStreamWriteStallMs` 5 seconds, `maxPendingDataLength` 4M)
and `--expose-gc`. It reads one short feed as a warm-up, then runs the row 5 times in that
process and prints the median with the smallest and the largest run. "Held" is `heapUsed` plus
`external` of the process after a forced collection, read from `/probe/memory`; "RSS" is the
resident set size `ps` reports, sampled every 100 ms; both are the growth over the value before
the row. The readers are `node:http` clients in the command's own process; the rows with 200
readers open them 50 at a time (200 connects at once overflow the listen queue of macOS, 128, on
either side), and the readers stay open. A row that takes longer than 5 minutes fails the run
instead of waiting. The result file has
the Node.js version, the platform, the CPU model, the package versions, the parameters and every
run. It writes nothing else to the disk.

The rows: 200 readers that keep up (300 events of 1 KiB each, one every 20 ms); one reader that
stops reading a feed of 3000 events of 16 KiB (46.9 MiB), watched until the server cuts it (up to
75 seconds); 200 readers that stop reading a feed of 220 events of 16 KiB each (3.4 MiB per
reader, under the limit of `@Sse()`), read 5 seconds after the last event was made (Leyyo's
stall limit of 5 seconds has acted by then); a reader
that takes at most 64 KiB every 100 ms from a feed of 1000 events of 16 KiB made one every
millisecond; one ticker with a burst of 3000 events of 16 KiB, one reader that stops reading and
one that reads.

Nothing else should run on the machine meanwhile: no other suite of the repository (a suite
rebuilds `workspaces/shared`, which the NestJS application imports), no second copy of the
command. The run of 2026-12-10 took about 9 minutes; the `--quick` form took 49 seconds on a busy
machine.

### Results

Measured on 2026-12-10 with `node workspaces/sse/commands/measure.cjs`: Node.js 24.22.1, darwin
24.2.0 arm64, Apple M3 Max (16 cores, 64 GiB); `@leyyo/core` 2.0.175, `@leyyo/server` 2.0.86,
`@leyyo/server-node` 2.0.25, `@leyyo/common-http` 2.0.67; `@nestjs/core`, `@nestjs/common`,
`@nestjs/platform-express` and `@nestjs/platform-fastify` 12.6.3, Express 5.3.0, Fastify 5.12.8,
rxjs 7.8.2. 5 runs per row, the median and (the smallest to the largest). "Held" is the heap in
use plus the memory outside it after a collection (`/probe/memory`), "RSS" the resident set size
`ps` reports; both as growth over the value before the row. Every run is in
`results/sse-2026-12-10.json`. No row failed or timed out.

The machine was not idle during the run: other programs were running on it (the load average of
the last minute was about 10 at the start and about 3.5 at the end, on 16 cores; the rows of
Leyyo ran first, under the higher load). The counts (events made, readers cut, producers that
wait) were the same in all 5 runs of every row; the times and the memory are to be read with
that load in mind.

"Equal" below means that the ranges overlap. The RSS is equal in that sense in every row, and
its ranges are wide for one reason: a process keeps the pages of its first run, so the largest
value of every RSS range is the first of the 5 runs in the fresh process and the later runs grow
less over it. The largest value says what the process took from the system; the median does
not.

The command ran earlier the same day with the same parameters on `@leyyo/core` 2.0.170 and
`@leyyo/server` 2.0.82. Where a number of Leyyo changed materially since that run, the older one
is given as "was".

#### Readers that keep up: 200 readers, 300 events of 1024 bytes each, one every 20 ms

| Side            | Events received                 | Time                   | Held, peak                   | RSS, peak                      | Held afterwards              | Producers afterwards |
| --------------- | ------------------------------- | ---------------------- | ---------------------------- | ------------------------------ | ---------------------------- | -------------------- |
| Leyyo           | 60000 (60000 to 60000) of 60000 | 6.7 s (6.7 s to 7.3 s) | 8.2 MiB (8.0 MiB to 9.2 MiB) | 9.2 MiB (0.2 MiB to 109.5 MiB) | 2.3 MiB (0.9 MiB to 3.3 MiB) | 0 (0 to 0)           |
| NestJS, Express | 60000 (60000 to 60000) of 60000 | 6.7 s (6.7 s to 6.7 s) | 8.1 MiB (5.6 MiB to 9.0 MiB) | 9.3 MiB (3.7 MiB to 50.9 MiB)  | 2.8 MiB (2.6 MiB to 3.7 MiB) | 0 (0 to 0)           |
| NestJS, Fastify | 60000 (60000 to 60000) of 60000 | 6.7 s (6.7 s to 6.7 s) | 6.4 MiB (5.5 MiB to 8.7 MiB) | 14.0 MiB (4.4 MiB to 43.8 MiB) | 2.8 MiB (2.4 MiB to 3.3 MiB) | 0 (0 to 0)           |

- Equal: every reader got every event on all three, and no producer was left.
- Equal: the time, 6.7 s on all three for a feed that itself lasts 6 s. Four of Leyyo's runs
  took 6.69 s to 6.76 s and one 7.33 s; NestJS took 6.70 s to 6.73 s (Express) and 6.69 s to
  6.72 s (Fastify). (Was 6.8 s on Leyyo against 6.6 s, with ranges that did not overlap.)
- Equal: what was held at the peak, 8.2 MiB on Leyyo, 8.1 MiB on Express and 6.4 MiB on Fastify;
  the ranges overlap (8.0 MiB to 9.2 MiB, 5.6 MiB to 9.0 MiB, 5.5 MiB to 8.7 MiB). The smallest
  runs of NestJS are about 2.5 MiB under the smallest of Leyyo. (Was 11.3 MiB on Leyyo, 11.0 MiB
  to 12.6 MiB, above both ranges of NestJS.)
- Equal: "Held afterwards", 2.3 MiB on Leyyo (0.9 MiB to 3.3 MiB) and 2.8 MiB on both adapters
  of NestJS (2.6 MiB to 3.7 MiB, 2.4 MiB to 3.3 MiB). (Was 3.9 MiB on Leyyo, 3.8 MiB to 4.6 MiB.)
  The command looks every 500 ms whether the answer of every reader has ended and reads
  `/probe/memory` once, as soon as it sees that: the figure is taken at most about half a second
  after the last reader closed (one memory probe and one wait of 500 ms), on every side. It is
  the growth at that moment over the start of the run, not memory the server keeps: the command
  does not read a second time, so the file does not say what is held later.

#### One reader that stops reading: 3000 events of 16384 bytes (46.9 MiB), one every 1 ms, watched for 75.0 s

| Side            | Events made after 1 s | Events made in all       | Cut by the server | Cut after              | Held, peak                   | RSS, peak                     | Held after it left            |
| --------------- | --------------------- | ------------------------ | ----------------- | ---------------------- | ---------------------------- | ----------------------------- | ----------------------------- |
| Leyyo           | 52 (52 to 52)         | 52 (52 to 52) of 3000    | yes               | 5.3 s (5.3 s to 5.3 s) | 0.3 MiB (0.2 MiB to 1.0 MiB) | 0.3 MiB (0.1 MiB to 2.7 MiB)  | 0.1 MiB (0.1 MiB to 0.5 MiB)  |
| NestJS, Express | –                     | 338 (338 to 338) of 3000 | yes               | 0.5 s (0.5 s to 0.5 s) | 3.6 MiB (3.2 MiB to 6.2 MiB) | 0.4 MiB (0.2 MiB to 9.8 MiB)  | 0.1 MiB (0.0 MiB to 0.2 MiB)  |
| NestJS, Fastify | –                     | 338 (338 to 338) of 3000 | yes               | 0.5 s (0.5 s to 0.5 s) | 3.6 MiB (2.9 MiB to 6.2 MiB) | 0.3 MiB (0.0 MiB to 10.4 MiB) | 0.0 MiB (-0.3 MiB to 0.2 MiB) |

- NestJS dropped the reader after 0.5 s, when its producer had made 338 events (5.3 MiB); the
  other 2662 were not made, and that reader does not get them. The first second has no value for
  NestJS because the reader was gone before it.
- Leyyo's producer made 52 events (0.8 MiB) and waited; the server cut the reader after 5.3 s,
  the default of `eventStreamWriteStallMs`. NestJS freed the connection about 5 s earlier. The
  command looks for the cut every 250 ms, so both times may be up to that much late.
- Held at the peak: 0.3 MiB on Leyyo against 3.6 MiB on both adapters of NestJS; the ranges do
  not overlap, and the difference is about 3 MiB for one reader. The peak is sampled every
  250 ms: of the half second of NestJS it has two samples at most, so what waited just before
  the drop (up to the 4M characters of the limit) may be higher than the table shows.
- Held after the reader left: equal.

#### Many readers that stop reading: 200 readers, 220 events of 16384 bytes each (3.4 MiB per reader, under the 4M characters of `@Sse()`), read 5.0 s after the last event was made

| Side            | Events made for the first reader | Producers that wait | Readers cut      | Held                               | Held per reader               | RSS, peak                        | Held after they left          |
| --------------- | -------------------------------- | ------------------- | ---------------- | ---------------------------------- | ----------------------------- | -------------------------------- | ----------------------------- |
| Leyyo           | 52 (52 to 52) of 220             | 200 (200 to 200)    | 200 (200 to 200) | 0.2 MiB (-1.4 MiB to 1.6 MiB)      | 0.0 MiB (-0.0 MiB to 0.0 MiB) | 25.8 MiB (8.2 MiB to 188.0 MiB)  | 0.2 MiB (-1.5 MiB to 1.6 MiB) |
| NestJS, Express | 220 (220 to 220) of 220          | 0 (0 to 0)          | 0 (0 to 0)       | 544.7 MiB (542.3 MiB to 545.7 MiB) | 2.7 MiB (2.7 MiB to 2.7 MiB)  | 26.9 MiB (12.1 MiB to 792.8 MiB) | 0.2 MiB (-2.2 MiB to 1.3 MiB) |
| NestJS, Fastify | 220 (220 to 220) of 220          | 0 (0 to 0)          | 0 (0 to 0)       | 544.3 MiB (541.5 MiB to 545.3 MiB) | 2.7 MiB (2.7 MiB to 2.7 MiB)  | 24.8 MiB (4.4 MiB to 790.1 MiB)  | 0.2 MiB (-2.7 MiB to 1.4 MiB) |

- Leyyo: all 200 producers waited after 52 of their 220 events, and 5 seconds later the server
  had cut all 200 readers at its stall limit. The process held 0.2 MiB more then than before the
  row (-1.4 MiB to 1.6 MiB), which is nothing per reader (was 24.2 MiB, 23.3 MiB to 25.7 MiB,
  on `@leyyo/server` 2.0.82). That value is read after the cut: the command waits until no
  producer makes an event any more (about a second) and then 5 seconds, so it reads within
  about a second of the cut. It is not what the process holds while the producers wait; this
  run does not measure that.
- NestJS: all 200 producers ran to their end, and the process held 544.7 MiB (Express) and
  544.3 MiB (Fastify) more, 2.7 MiB per reader, still there 5 seconds later, with no reader cut.
  That is about 544 MiB more than Leyyo at that moment, for 200 readers.
- The two results are not the same kind: the 200 readers of NestJS are still connected and get
  all 220 events when they read again (nvl-t944); the 200 readers of Leyyo are gone after 5
  seconds without a byte read and have to connect again. For a reader that pauses that long
  NestJS is ahead, for the memory of the server Leyyo is.
- One second after the readers left: equal, 0.2 MiB over the value before the row on all three.
- RSS: equal by the ranges; the first run of each process grew by 188.0 MiB on Leyyo, 792.8 MiB
  on Express and 790.1 MiB on Fastify.

#### A reader slower than its feed: 1000 events of 16384 bytes, one every 1 ms; the reader takes at most 65536 bytes every 100 ms

| Side            | Events made                 | Events received     | Cut by the server | Time                      | Held, peak                   | RSS, peak                    |
| --------------- | --------------------------- | ------------------- | ----------------- | ------------------------- | ---------------------------- | ---------------------------- |
| Leyyo           | 1000 (1000 to 1000) of 1000 | 1000 (1000 to 1000) | no                | 25.5 s (25.4 s to 25.6 s) | 0.6 MiB (0.5 MiB to 1.8 MiB) | 0.6 MiB (0.6 MiB to 5.4 MiB) |
| NestJS, Express | 354 (354 to 354) of 1000    | 66 (66 to 66)       | yes               | 1.6 s (1.6 s to 1.6 s)    | 3.8 MiB (3.3 MiB to 6.1 MiB) | 0.6 MiB (0.2 MiB to 7.4 MiB) |
| NestJS, Fastify | 354 (354 to 354) of 1000    | 66 (66 to 66)       | yes               | 1.6 s (1.6 s to 1.6 s)    | 3.3 MiB (3.2 MiB to 6.3 MiB) | 0.7 MiB (0.1 MiB to 7.9 MiB) |

- Leyyo delivered all 1000 events in 25.5 s, which is the reader's pace (64 KiB every 100 ms for
  15.6 MiB), and did not cut the reader; the process held 0.6 MiB more at the peak.
- NestJS dropped the reader after 1.6 s: its producer had made 354 events, the reader had got 66,
  and the other 934 of the 1000 did not reach it. The process held 3.8 MiB (Express) and 3.3 MiB
  (Fastify) more at the peak; the ranges do not overlap with Leyyo's, the difference is about
  3 MiB.

#### One ticker for every reader, one reader stops reading: a burst of 3000 events of 16384 bytes (46.9 MiB), one every 1 ms, watched for 75.0 s

| Side            | Events taken for the stalled reader | Events the other reader got | Stalled reader cut | Cut after              | Held, peak                      | RSS, peak                      | Held after both left          |
| --------------- | ----------------------------------- | --------------------------- | ------------------ | ---------------------- | ------------------------------- | ------------------------------ | ----------------------------- |
| Leyyo           | 53 (53 to 53)                       | 3000 (3000 to 3000) of 3000 | yes                | 5.3 s (5.2 s to 5.3 s) | 48.6 MiB (46.8 MiB to 49.7 MiB) | 15.9 MiB (1.2 MiB to 77.7 MiB) | 0.2 MiB (-1.7 MiB to 0.8 MiB) |
| NestJS, Express | 339 (339 to 339)                    | 3000 (3000 to 3000) of 3000 | yes                | 0.5 s (0.5 s to 0.5 s) | 3.2 MiB (3.1 MiB to 4.4 MiB)    | 0.1 MiB (0.0 MiB to 12.3 MiB)  | 0.4 MiB (0.3 MiB to 3.5 MiB)  |
| NestJS, Fastify | 339 (339 to 339)                    | 3000 (3000 to 3000) of 3000 | yes                | 0.5 s (0.5 s to 0.5 s) | 3.1 MiB (2.6 MiB to 3.7 MiB)    | 0.0 MiB (0.0 MiB to 13.6 MiB)  | 1.9 MiB (0.2 MiB to 3.2 MiB)  |

- Equal: the reader that reads got all 3000 events on all three.
- NestJS dropped the stalled reader after 0.5 s and held 3.2 MiB (Express) and 3.1 MiB (Fastify)
  more at the peak.
- Leyyo's generator took 53 events and waited; the queue of `on()` in front of it kept the rest
  of the burst: the process held 48.6 MiB more at the peak (the burst is 46.9 MiB; was 53.2 MiB
  on `@leyyo/server` 2.0.82) until the server cut the reader after 5.3 s. The limit of 5 seconds
  bounds the time, not the amount: the burst lasts 3 seconds, so all of it was in the queue
  before the cut. That is about 45 MiB more than NestJS, for one stalled reader, for 5 seconds;
  NestJS is ahead in this row.
- Held after both readers left: equal.

Express and the Fastify adapter gave the same counts in every row, and their times and memory
are equal.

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
  8 MiB of a 23.4 MiB burst until the stall limit cut the reader (nvl-t942). Measured with the
  defaults and a burst of 46.9 MiB: NestJS dropped the reader after 0.5 s and held 3.2 MiB
  (Express) and 3.1 MiB (Fastify) more at its peak; Leyyo held 48.6 MiB more until it cut the
  reader after 5.3 s. The bound is the developer's to write there.
- **Ahead: the head of the answer comes at once** (nvl-t946). Leyyo writes it with the first
  chunk: the first event, or the keep-alive comment after 15 seconds (nvl-t939), so an
  `EventSource` stays in `CONNECTING` and a proxy sees no byte until then.
- **Ahead: a reader that leaves stops an operator pipeline with nothing written** (nvl-t946);
  Leyyo's generator has to take `ctx.signal` in its waits (nvl-t939), and one that does not is
  left in its wait (nvl-t940). The forgotten forms differ the other way: Leyyo's stops at the
  end of its wait and is warned of, the observable without a teardown runs on with no line
  (nvl-t946).
- **Ahead for a reader that reads nothing on a fast feed: it is dropped as soon as 4M characters
  wait** (nvl-t945), where Leyyo keeps the connection and the paused producer for
  `eventStreamWriteStallMs`, 5 seconds by default (nvl-t938): measured, 0.5 s against 5.3 s. The same rule is behind for a reader that is only
  slow, or that pauses on a fast feed: it is dropped and loses the rest (nvl-t945), where Leyyo
  delivers every event at the reader's pace (nvl-t937): measured, the reader that takes 64 KiB
  every 100 ms was dropped after 1.6 s with 66 of 1000 events, and got all 1000 in 25.5 s from
  Leyyo.
- **Ahead for a reader that pauses longer than Leyyo's stall limit on a feed under 4M
  characters: it is kept**, and gets every event when it reads again (nvl-t944, asserted for 4
  seconds). Measured 5 seconds after the last event: none of the 200 readers cut, where Leyyo
  had cut all 200. The memory is the other way then, and by much more: 544.7 MiB (Express) and
  544.3 MiB (Fastify) held against 0.2 MiB, which the command reads after Leyyo's cut.
- **Equal: 200 readers that keep up, in memory and in time**: 8.1 MiB (Express) and 6.4 MiB
  (Fastify) against 8.2 MiB held at the peak, and 2.8 MiB on both adapters against 2.3 MiB when
  the last reader had ended (read at most about half a second after it); the ranges overlap in
  both. The feed of 6 s was read in 6.7 s on all three. NestJS was ahead in all three columns in
  the run on `@leyyo/server` 2.0.82 (findings 8 and 9).
- **Equal: the memory of 200 stalled readers one second after they left**: 0.2 MiB over the
  value before the row on all three (finding 7).
- **Equal: readers that keep up** get every event in order with its id and name (nvl-t935,
  nvl-t943), one reader or 100 (nvl-t941, nvl-t947); measured with 200 readers, 60000 of 60000
  events on all three.
- **Equal: the RSS** in every row of the command (the ranges overlap), and what is held after one
  stalled reader left and after the two readers of the shared ticker left.
- **Equal: a finished feed writes nothing**, on both sides (nvl-t935, nvl-t943). Leyyo's
  process writes no line on stdout or stderr since `@leyyo/server` 2.0.80 (2.0.79 printed a
  `MaxListenersExceededWarning` of Node.js on stderr for every stream answer, and the versions
  before it a `warn` line; finding 1). The Leyyo test asserts that the output is empty, the
  NestJS one that it has no `WARN` or `ERROR` line.
- **Equal: one warning per cut reader** (nvl-t938, nvl-t945). Leyyo's names the route, the
  correlation id of the call and the limit that acted, the NestJS one the amount that waited
  and its limit.
- **Equal on the adapters**: the Fastify adapter gave the same result as Express in every row
  measured on it (nvl-t949), so it has no column of its own in the suite's table; the command
  measures it as its own row.

## Findings on the Leyyo side

1. Fixed in `@leyyo/server` 2.0.80: **a stream answer no longer makes Node.js print a
   `MaxListenersExceededWarning`**; the process writes nothing for a finished feed, on stdout or
   stderr (nvl-t935). Was, in 2.0.79 only:
   `(node:…) MaxListenersExceededWarning: Possible EventEmitter memory leak detected. 11 close listeners added to [ServerResponse]. MaxListeners is 10.`
   on stderr, once per answer of an `@EventStream` route (not a leak: the 11 listeners were
   added once and went with the answer; the eleventh was the one of `_guardWholeStall`, which
   adds no `close` listener any more). Fixed in 2.0.79: a stream that was written to its end is
   no longer logged as one that was not (was: a `warn` line,
   `a stream was not written to its end`, for every feed that ended normally).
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
   Measured with the defaults: one stalled reader of a burst of 46.9 MiB made the process hold
   48.6 MiB more (46.8 MiB to 49.7 MiB) for 5.3 s; NestJS held 3.2 MiB and 3.1 MiB more for
   0.5 s. The limit of 5 seconds bounds the time, not the amount: a burst shorter than the limit (3 seconds here) is whole in the
   queue before the cut.
5. Fixed in `@leyyo/server` 2.0.80: **the warning of a cut event stream names the limit that
   acted** (nvl-t938): `"fields":{"eventStreamWriteStallMs":5000,…}` for a reader cut by
   `eventStreamWriteStallMs` (`3000` as the suite sets it), and no `streamWriteStallMs` field
   (was: `"streamWriteStallMs":5000` while `streamWriteStallMs` is 60000). The other half of the
   rule (`streamWriteStallMs` in the line when it is the smaller limit, or for a stream that is
   no event stream) is read from the code (`dist/server/provider.js`), not run: the
   applications have no such route. Fixed in 2.0.79: the line is in the context of its call,
   with the correlation id and the route (was: in the `app` context, with neither).
6. Lint, not behaviour: the `async *` handler of the README's example needs a JSDoc
   `@yields {Tick} …` with the type in braces to pass the repository's lint
   (`jsdoc/require-yields`, `jsdoc/require-yields-type`).
7. No longer seen since `@leyyo/server` 2.0.82: **one second after 200 stalled readers left, the
   process held 0.2 MiB more than before them** (-1.5 MiB to 1.6 MiB in the 5 runs; the row
   "Many readers that stop reading" of the command), as NestJS did. Was, on 2.0.78: 20.4 MiB.
   The server cuts those readers after 5 seconds, before they leave; what the command reads
   within about a second of that cut is 0.2 MiB too on `@leyyo/server` 2.0.86 (-1.4 MiB to
   1.6 MiB; was 24.2 MiB on 2.0.82). Readers that leave while their producers still wait (a
   stall shorter than the limit) are not in this run, and no test asserts the memory after them.
8. No longer seen on `@leyyo/server` 2.0.86: **200 readers that keep up hold as much while they
   read as on NestJS**, 8.2 MiB (8.0 MiB to 9.2 MiB) against 8.1 MiB and 6.4 MiB at the peak, with
   ranges that overlap (the row "Readers that keep up"). Was, on 2.0.82: 11.3 MiB against 6.7 MiB
   and 6.4 MiB, about 24 KiB more per reader.
9. No longer seen on `@leyyo/server` 2.0.86: **when the last of 200 readers that kept up had
   ended, the process held 2.3 MiB more than before them** (0.9 MiB to 3.3 MiB; the row "Readers
   that keep up"), against 2.8 MiB on both adapters of NestJS, with ranges that overlap. Was, on
   2.0.82: 3.9 MiB (3.8 MiB to 4.6 MiB) against 2.3 MiB and 2.2 MiB. The command reads this once,
   at most about half a second after the last reader closed (one memory probe and one wait of
   500 ms), and each of the 5 runs is the growth over its own start: on either side the figure
   is what is held at that moment, and the file does not say what is held later.

## Not measured

- **A reader slower than its feed, in the suite.** The command measures it (the row "A reader
  slower than its feed": Leyyo delivered all 1000 events at the reader's pace, NestJS dropped the
  reader after 66), but no test asserts it.
- **What Leyyo holds while many stalled readers are still connected**, before its stall limit
  cuts them, and after readers that leave before that (finding 7); and what it holds later than
  the moment 200 readers that kept up ended (finding 9).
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
- Timings in the suite: it asserts what waited, what was cut and what was held against bounds,
  not how fast. The command's times were taken on a machine that was not idle (see "Results").
