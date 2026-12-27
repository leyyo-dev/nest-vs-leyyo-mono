# Server-sent events with a slow reader

The stock feed of the Velo web shop is a stream of server-sent events. A reader keeps up, stops
reading while the server keeps producing, leaves, or comes with many others: does the server's
memory grow, is the producer stopped, and what does the developer write for it (nvl-65)? Each
side is one application, built with its own compiler settings and started from `dist/` as a real
process with `NODE_ENV=production` and the log level each framework has by default. The reader
is a client of the suite on `node:http` that can stop reading (the buffers of the connection
fill and stay full), read again and close its connection.

```sh
npm test -w @leyyo/nest-vs-leyyo-sse                 # the facts, about 40 seconds
node workspaces/sse/commands/measure.cjs             # the numbers, about 9 minutes, alone on the machine
```

It needs no container.

Tested (2026-12-11): Node.js 24.22.1,
TypeScript 6.0.3, macOS (Darwin 24.2.0, arm64, Apple M3 Max) over the loopback interface;
`@nestjs/core`, `@nestjs/common`, `@nestjs/platform-express`
(Express 5.3.0) and `@nestjs/platform-fastify` (Fastify 5.12.8) 12.6.3, rxjs 7.8.2,
class-validator 0.15.1, class-transformer 0.5.1; `@leyyo/core` 2.0.184, `@leyyo/server` 2.0.92 on
`@leyyo/server-node` 2.0.26, `@leyyo/common-http` 2.0.70, `@leyyo/security` 2.0.34. The suite ran
on these; the numbers of `commands/measure.cjs` are of `@leyyo/core` 2.0.181 and `@leyyo/server`
2.0.90 ("Results"), and 2.0.92 changed only the fields of a warning (finding 11). nvl-t941 ran
again on `@leyyo/core` 2.0.196 and `@leyyo/server` 2.0.98: the hint of a pulled stream is said
once per route since 2.0.98 (once per process on 2.0.93 to 2.0.97).

Leyyo has two kinds of event stream since `@leyyo/server` 2.0.90, told by one option of the
route. The default is pulled: the server asks the handler for the next event only when the
reader's socket has room, so the producer waits for its reader and a reader that pauses loses
nothing. A route that says `@EventStream({ source: 'push' })` has a source nobody can pause (the
shared ticker here): the server reads its events ahead into a queue counted in bytes and cuts a
reader more than `eventStreamMaxQueuedBytes` behind (1 MiB by default) at once. The feeds of a
reader's own are pulled in the sample, the shared ticker is pushed; the suite asserts both.

Neighbours: `workspaces/abort` measures a client that leaves a route that answers once (the
signal of the call, nvl-59) and left streams out; this topic is its stream half.
`workspaces/websocket` is the other push channel of the repository (who may connect, A21; the
root README has its row) and `workspaces/output-routes` what a route answers once; neither
measures a stream.

## What each side writes

| Part                        | Leyyo                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | NestJS                                                                                                                                                                       |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The route                   | `@Get('/ticks')` with `@EventStream({ id: 'seq', event: 'tick' })` of `@leyyo/common-http` and `@Output(TickDto)`; the handler is an `async *` method that yields the items ("Streams" of the `@leyyo/core` README, `@leyyo/server`)                                                                                                                                                                                                                                   | `@Sse('ticks')`; the handler returns an `Observable<MessageEvent>`, `interval(...).pipe(map(...))` as the documentation (Techniques, Server-Sent Events) writes it           |
| Who sets the pace           | the reader, by default (`source: 'pull'`): the server asks the generator for the next item only when the socket has room ("By default an event stream is pulled ... a reader that pauses or reads slowly gets every event")                                                                                                                                                                                                                                            | the producer: an observable cannot be paused; events wait in memory, and past `maxPendingDataLength` characters (4M by default, an option of `@Sse()`) the reader is dropped |
| A reader that reads nothing | cut after `eventStreamWriteStallMs` (5 seconds by default, `SERVER_EVENT_STREAM_WRITE_STALL_MS`, `.http({ eventStreamWriteStallMs })`); `streamWriteStallMs` (60 seconds) is the limit of every other stream, the smaller of the two acts                                                                                                                                                                                                                              | no time limit; the limit is the amount that waits                                                                                                                            |
| A reader that leaves        | the server calls `return()` of the generator; a wait inside it takes `ctx.signal` ("a source waiting on its own I/O should take the signal")                                                                                                                                                                                                                                                                                                                           | the server unsubscribes; `@SseSignal()` gives a signal for work before the observable exists                                                                                 |
| A source nobody can pause   | `source: 'push'` on `@EventStream`, around `on(emitter, 'tick', { signal })` of `node:events` inside the generator: the server reads the events ahead into a queue and cuts a reader more than `eventStreamMaxQueuedBytes` behind (1 MiB by default, `SERVER_EVENT_STREAM_MAX_QUEUED_BYTES`, `.http({ eventStreamMaxQueuedBytes })`, `0` turns the queue off); the `@leyyo/pubsub` README has `pubsub.iterate` with `maxHeld` (not installed here, see "Not measured") | `subject.asObservable()`                                                                                                                                                     |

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
application started with no limit set. One more Leyyo application runs with
`SERVER_EVENT_STREAM_MAX_QUEUED_BYTES=0` for nvl-t989. Counts and amounts "here" are of one run
on the machine above; the tests assert the bounds next to them.

| The reader                                                                                                | Leyyo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | NestJS (Express; the Fastify adapter the same, nvl-t949)                                                                                                                                                       |
| --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| keeps up, 200 events                                                                                      | all 200 in order, each with `id:` and `event: tick`, `text/event-stream; charset=utf-8`; the answer ends with the feed (nvl-t935)                                                                                                                                                                                                                                                                                                                                                                         | all 200 in order, each with `id:` and `event: tick`, `text/event-stream`; the answer ends with the feed (nvl-t943)                                                                                             |
| stops reading a feed of 3000 events (46.9 MiB)                                                            | the producer waits: it made fewer than 750 events (52 here), is not stopped, makes none in the next half second, and the process holds less than 8 MiB more; nothing is read ahead and no line is written (nvl-t936)                                                                                                                                                                                                                                                                                      | the producer goes on; once more than 4M characters wait, the reader is dropped with one warning, the producer unsubscribed and the waiting events released (nvl-t945)                                          |
| stops reading a feed of 220 events (3.6M characters, under 4M)                                            | the producer waits (the same as above)                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | the producer runs to its end; the events wait in memory, still there 4 seconds later, no warning; all 220 arrive when the reader reads again (nvl-t944)                                                        |
| reads again after 0.7 seconds, 1500 events                                                                | all 1500 in order, none lost, the reader is not cut and no line is written (nvl-t937)                                                                                                                                                                                                                                                                                                                                                                                                                     | under the limit all arrive (nvl-t944); over it the reader was dropped and the rest of the feed is lost (nvl-t945)                                                                                              |
| reads nothing for good                                                                                    | cut after `eventStreamWriteStallMs` (not before 3 seconds as set here, not before 5 seconds with nothing set) with one warning that says `eventSource` `pull` and the hint of a pulled stream, the producer stopped, having made no event in its last second, the connection destroyed (nvl-t938)                                                                                                                                                                                                         | under the limit: kept as long as the connection is open (asserted for 4 seconds, nvl-t944); over it: dropped (nvl-t945); `maxPendingDataLength: 256 * 1024` on the route drops it that much earlier (nvl-t950) |
| leaves, between two events and in a fast feed                                                             | the producer is stopped and makes nothing afterwards, with no line in the process output, when its wait takes `ctx.signal` (nvl-t939)                                                                                                                                                                                                                                                                                                                                                                     | the producer is stopped and makes nothing afterwards, with nothing written and no log line (nvl-t946)                                                                                                          |
| leaves, and the developer forgot something                                                                | the signal forgotten in the wait: the generator is left in its wait (8 seconds here), makes one more event for nobody and stops then; one `warn` line says so (nvl-t940)                                                                                                                                                                                                                                                                                                                                  | `new Observable(...)` without a teardown function: its timer makes all 1500 events for nobody, with no log line (nvl-t946)                                                                                     |
| 100 readers that keep up, 50 events of 1 KiB each                                                         | every reader gets its 50 events in order (nvl-t941)                                                                                                                                                                                                                                                                                                                                                                                                                                                       | every reader gets its 50 events in order (nvl-t947)                                                                                                                                                            |
| 40 readers that stop reading, 220 events each (under 4M)                                                  | 40 producers wait; the process holds less than 24 MiB more; after the stall limit all 40 are cut, with a warning each (all 40 with `eventSource` `pull`; the hint only on the first stalled stream of each pulled route, since `@leyyo/server` 2.0.98: the first of `/feed/ticks` in the process, and again the first of `/feed/ticks-forgotten` after them, not its second), and no producer runs (nvl-t941)                                                                                             | all 40 producers run to their end; the process holds more than 40 MiB more, still 4 seconds later, no reader dropped; released when the readers leave (nvl-t947)                                               |
| stops reading a shared source: one ticker, 1500 events (23.4 MiB)                                         | the route says `source: 'push'`: the reader is cut at once when 1 MiB waits for it in the server's queue (after 117 events here: the small first one, 52 its socket took and 64 that waited), with one warning; the process held less than 8 MiB more at its peak (0.2 MiB here); the stalled reader could still read what its socket had taken (49 events here), the queued ones were dropped; the reader that reads got all 1500 (nvl-t942)                                                             | dropped with one warning when 4M characters waited; the process held less than 16 MiB more at its peak; the reader that reads got all 1500 (nvl-t948)                                                          |
| stops reading the shared source, the server's queue turned off (`SERVER_EVENT_STREAM_MAX_QUEUED_BYTES=0`) | `on()` of `node:events` queues what the reader did not take, inside the handler: more than 64 events waited (1448 of 1500 here) and the process held more than half of their bytes (25.2 MiB here) until the reader was cut at the stall limit, with a warning that has no `queuedBytes` but says `eventSource` `push` and, in its hint, that the events waited in the handler without a bound and that `SERVER_EVENT_STREAM_MAX_QUEUED_BYTES` bounds them; the reader that reads got all 1500 (nvl-t989) | not run: the limit of `@Sse()` was on in every scenario                                                                                                                                                        |
| reads nothing of a slow shared source: 80 events of 32 KiB, one every 125 ms                              | under 1 MiB behind, so the stall limit cuts it and not the queue; its warning says the `queuedBytes` read ahead for it meanwhile (754837 here, 23 events), which were dropped, and `eventSource` `push` with no hint; the reader that reads got all 80 (nvl-t990)                                                                                                                                                                                                                                         | not run; by the rule of nvl-t944 a reader under 4M characters is kept                                                                                                                                          |
| the head of the answer of a quiet feed (first event after 4 seconds)                                      | comes at once, before the first event: the answer starts with an `: open` comment since `@leyyo/server` 2.0.162 (nvl-t939); before, it came with the first event                                                                                                                                                                                                                                                                                                                                          | comes before the first event (nvl-t946)                                                                                                                                                                        |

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
- **A source that cannot be paused** (a ticker, a broker subscription, an event bus) is the
  NestJS case on both sides: slowing the generator down does not slow the source. NestJS bounds
  it at 4M characters out of the box (nvl-t948). Leyyo bounds it when the route says
  `source: 'push'`: the server reads the source ahead and cuts a reader once 1 MiB waits for it
  (nvl-t942), a quarter of the NestJS limit; a slow source that stays under it is cut by the
  stall limit, and the warning says how much waited (nvl-t990). The queued events are dropped
  with the connection, as on NestJS. Without the queue (`eventStreamMaxQueuedBytes: 0`) the
  generator waits and the queue in front of it (`on()` of `node:events` here) grows unseen
  until the stall limit cuts the reader; the warning of that cut says so in a hint since
  `@leyyo/server` 2.0.92, without an amount (nvl-t989). A push route without the option is
  pulled the same way (not asserted since the sample has the option); its warning would carry
  the hint of a pulled stream, which names `source: 'push'`, on the first stream of that route
  cut at the stall limit (since `@leyyo/server` 2.0.98 the hint is said once per route, so a
  route that forgot the option is told whatever stalled before it on other routes; asserted
  on the two pulled feeds, nvl-t938 and nvl-t941).

### What is logged

| Case                                                                      | Leyyo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | NestJS                                                                                                                                                                                           |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| a feed read to its end                                                    | nothing, on stdout or stderr (nvl-t935; fixed in `@leyyo/server` 2.0.79: was a `warn` line, `a stream was not written to its end`; fixed in 2.0.80: was a `MaxListenersExceededWarning` of Node.js on stderr for every stream answer, finding 1)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | nothing (nvl-t943)                                                                                                                                                                               |
| a reader cut because it read nothing                                      | `warn`, `leyyo.http.ReplyStream`: `a stream was stopped, its client read nothing` with `{"eventStreamWriteStallMs":3000,"eventSource":"pull","hint":"…","bufferedBytes":…}` (the limit that acted, by its name, since `@leyyo/server` 2.0.80, finding 5; the source and the hint since 2.0.92, finding 11; the hint of a pulled stream on the first such line of each route only since 2.0.98, nvl-t941), in the context of the call with its correlation id and `"http.route":"/feed/ticks"` (nvl-t938, nvl-t941); on a push route `"queuedBytes":…,"eventSource":"push"` and no hint, what was read ahead for the reader (nvl-t990); on a push route with the queue off `"eventSource":"push","hint":"…"` and no `queuedBytes` (nvl-t989) | `WARN [RouterResponseController] The client is not reading its events: 4201472 character(s) of events are queued for it, which exceeds the maximum allowed 4194304` (nvl-t945; the count varies) |
| a reader of a source nobody can pause, cut because too much waited for it | `warn`, `leyyo.http.ReplyStream`: `a stream was stopped, its client fell behind` with `{"eventStreamMaxQueuedBytes":1048576,"queuedBytes":1051620,"bufferedBytes":…}` (the limit, and what waited: over it by less than one event), in the context of the call with its correlation id and `"http.route":"/feed/shared"` (nvl-t942)                                                                                                                                                                                                                                                                                                                                                                                                         | the same `WARN` line as above (nvl-t948)                                                                                                                                                         |
| a reader that left                                                        | nothing, on stdout or stderr (nvl-t939)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | nothing (nvl-t946)                                                                                                                                                                               |
| a producer that did not stop                                              | `warn`, `FeedController`: `a stream source did not stop in time; the stream ended without it` with `{"graceMs":1000}`, in the context of the call with its route (nvl-t940)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | nothing: the timer of an observable without a teardown runs on unseen (nvl-t946)                                                                                                                 |

Leyyo's warning of a cut reader names the route and the correlation id of its call since
`@leyyo/server` 2.0.79 and the limit that cut it (`eventStreamWriteStallMs` with its value) since
2.0.80 (nvl-t938); the NestJS one names neither the route nor a correlation id, and says the
amount that waited and its limit (nvl-t945). Leyyo's warnings of a push route say the amount
too (`queuedBytes`, nvl-t942, nvl-t990); those of a pulled route have none to say, since
nothing waits on the server (nvl-t938).

Since `@leyyo/server` 2.0.92 the warning of a reader that read nothing also names the source of
its stream (`eventSource`) and, where the server cannot see what waits, carries a hint
(finding 11). The suite asserts the three forms, each hint whole as the package writes it:

| The stream                                          | `eventSource` | `hint`                                                                                                                                                                                                                                                       | Test               |
| --------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------ |
| pulled (`/feed/ticks`)                              | `pull`        | `A pull stream holds its producer while the client reads nothing; a handler that keeps events of its own meanwhile (a shared ticker, a subscription) grows unseen here: declare it @EventStream({ source: "push" }) so eventStreamMaxQueuedBytes bounds it.` | nvl-t938, nvl-t941 |
| push, the queue on (`/feed/shared`)                 | `push`        | none; `queuedBytes` says what waited                                                                                                                                                                                                                         | nvl-t990           |
| push, the queue off (`/feed/shared`, the limit `0`) | `push`        | `eventStreamMaxQueuedBytes is 0: the events of this push stream wait in the handler without a bound until this cut; set SERVER_EVENT_STREAM_MAX_QUEUED_BYTES to cut a reader that falls behind sooner.`                                                      | nvl-t989           |

The hint of a pulled stream is said once per route since `@leyyo/server` 2.0.98 (on 2.0.92 it
was on every such line, on 2.0.93 to 2.0.97 once per process): the first event stream of a
pulled route cut at the stall limit carries it, also
where the handler keeps nothing of its own (the feeds of `/feed/ticks` make their events
themselves; the server cannot tell the two apart), and every later one of that route has the
same fields without `hint`: of the 40 readers of nvl-t941 one line has it when no reader of
`/feed/ticks` stalled before, none when one did (in the suite the reader of nvl-t938 took it).
The route is what counts: after those 40 lines the first stalled reader of the second pulled
route of the sample, `/feed/ticks-forgotten`, gets the hint again and the second one of that
route does not (nvl-t941). The warning of a reader cut for being behind
(`its client fell behind`) is as it was: the limit, `queuedBytes`, `bufferedBytes` (nvl-t942).

## Code

Lines without blanks and comments.

| What                                      | Leyyo                                                                                                                                                     | NestJS                                                                                                        |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| the feed route with its producer          | 16 lines in `feed.controller.ts`: 4 decorators and an `async *` method                                                                                    | 19 lines in `feed.controller.ts`: `@Sse('ticks')` and its method (4), the `interval` pipeline (13), 2 helpers |
| the query of the feed                     | 1 file, 11 lines (`feed-query.dto.ts`)                                                                                                                    | 1 file, 18 lines (`feed-query.dto.ts`)                                                                        |
| the type of an event                      | 1 file, 13 lines (`tick.dto.ts`, checked by `@Output`)                                                                                                    | 4 lines (an interface; nothing checks an event)                                                               |
| the producer waits for the reader         | 0 lines                                                                                                                                                   | not possible with an observable                                                                               |
| a stalled reader is cut                   | 0 lines; 1 env key to change the time                                                                                                                     | 0 lines; 1 option of `@Sse()` to change the amount                                                            |
| a source nobody can pause is bounded      | 1 option of `@EventStream`, `source: 'push'`; 1 env key to change the amount                                                                              | 0 lines; 1 option of `@Sse()` to change the amount                                                            |
| the producer stops when the reader leaves | 1 argument in every wait of the generator, `{ signal: ctx.signal }`, and `ctx: HandlerContext`                                                            | 0 lines with rxjs operators; a teardown function in a hand-made observable                                    |
| the shared feed route                     | 15 lines in `feed.controller.ts` (`source: 'push'` is on the line of `@EventStream`), 5 in `ticker.ts` (`on(emitter, 'tick', { signal })` in a generator) | 13 lines in `feed.controller.ts`, 3 in `ticker.service.ts` (`asObservable()`)                                 |
| the application (all files of `src/`)     | 17 files, 296 lines                                                                                                                                       | 12 files, 223 lines (with the Fastify entry point, the `ticks-tight` and `ticks-forgotten` routes)            |

## What silently breaks when the developer forgets

| Forgotten                                                 | Leyyo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | NestJS                                                                                                           |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| backpressure                                              | nothing to forget for a generator that makes its items (nvl-t936)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | nothing to write: the default limit holds (nvl-t945)                                                             |
| a bound on a source that cannot be paused                 | `source: 'push'` forgotten on the route, or the queue turned off: the stream is pulled, and the queue in front of the generator (`on()`) grows unseen until the stall limit, 5 seconds by default; no warning before the cut and no amount in it, but since `@leyyo/server` 2.0.92 a hint in it that says where to look: `source: 'push'` for a pulled route (the hint asserted in nvl-t938; since 2.0.98 on the first stream of each pulled route that is cut so, nvl-t941), `SERVER_EVENT_STREAM_MAX_QUEUED_BYTES` with the queue turned off (nvl-t989) | nothing to forget: 4M characters per reader (nvl-t948)                                                           |
| the signal in a wait of the generator                     | the producer stays in its wait after the reader left, then stops; warned of (nvl-t940)                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | no such form                                                                                                     |
| `source: 'push'` on a feed that could wait for its reader | a reader that only pauses or reads slowly is cut once it is 1 MiB behind and loses the rest, as on NestJS at 4M characters (documented in the `@leyyo/server` README; not run, the sample's own feeds are pulled)                                                                                                                                                                                                                                                                                                                                         | no such choice: every `@Sse()` route is pushed (nvl-t945)                                                        |
| the teardown of a hand-made observable                    | no such form                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | the producer runs to its end, or for good if it has none; no log line (nvl-t946)                                 |
| `Last-Event-ID` in the handler                            | a reader cut at the stall limit or the queue limit starts the feed again from its beginning when it reconnects (not measured)                                                                                                                                                                                                                                                                                                                                                                                                                             | a reader dropped at the limit starts the feed again from its beginning when it reconnects (not measured)         |
| many stalled readers under the limit                      | bounded by the buffers of the connections (nvl-t941)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | up to 4M characters each, with no time limit (nvl-t947); a tighter `maxPendingDataLength` is the knob (nvl-t950) |

## The numbers: `commands/measure.cjs`

```sh
npm run build -w @leyyo/nest-vs-leyyo-sse-leyyo -w @leyyo/nest-vs-leyyo-sse-nest
node workspaces/sse/commands/measure.cjs            # about 9 minutes; writes results/sse-<date>.json
node workspaces/sse/commands/measure.cjs --quick    # under a minute, to see that it works
node workspaces/sse/commands/measure.cjs --rows slow,shared --runs 3   # some rows, nothing written
```

Method: the command starts one application at a time (Leyyo, Leyyo with the queue of its push
routes turned off, NestJS on Express, NestJS on Fastify), a fresh process per row, with
`NODE_ENV=production`, the default log level, the default limits of both frameworks
(`eventStreamWriteStallMs` 5 seconds and `eventStreamMaxQueuedBytes` 1 MiB,
`maxPendingDataLength` 4M) and `--expose-gc`. "Leyyo, queue off" is the same build started with
`SERVER_EVENT_STREAM_MAX_QUEUED_BYTES=0`; it runs the shared ticker only, since the queue acts
on no other row of the sample (the feeds of a reader's own are pulled). The command reads one
short feed as a warm-up, then runs the row 5 times in that process and prints the median with
the smallest and the largest run. "Held" is `heapUsed` plus `external` of the process after a
forced collection, read from `/probe/memory` and sampled every 250 ms while a stalled reader is
watched (every 500 ms for the readers that keep up); "RSS" is the resident set size `ps`
reports, sampled every 100 ms; both are the growth over the value before the row. "Cut by" is
the limit whose warning the application logged (the queue limit or the stall limit on Leyyo, the
pending limit on NestJS), "Cut after" the time from the request to the arrival of that warning
in the application's output; after a cut the reader reads what its connection still holds, for
at most 5 seconds. The readers are `node:http` clients in the command's own process; the rows
with 200 readers open them 50 at a time (200 connects at once overflow the listen queue of
macOS, 128, on either side), and the readers stay open. A row that takes longer than 5 minutes
fails the run instead of waiting. The result file has the Node.js version, the platform, the CPU
model, the package versions, the parameters, the sides with what each was started with, and
every run. It writes nothing else to the disk.

The rows: 200 readers that keep up (300 events of 1 KiB each, one every 20 ms); one reader that
stops reading a feed of 3000 events of 16 KiB (46.9 MiB), watched until the server cuts it (up
to 75 seconds); 200 readers that stop reading a feed of 220 events of 16 KiB each (3.4 MiB per
reader, under the limit of `@Sse()`), the held memory sampled from the first connect until 5
seconds after the last event was made and read once more at that moment (Leyyo's stall limit of
5 seconds has acted by then); a reader that takes at most 64 KiB every 100 ms from a feed of
1000 events of 16 KiB made one every millisecond; one ticker with a burst of 3000 events of 16
KiB, one reader that stops reading and one that reads, watched until the stalled reader is cut.

Nothing else should run on the machine meanwhile: no other suite of the repository (a suite
rebuilds `workspaces/shared`, which the NestJS application imports), no second copy of the
command. The run of 2026-12-11 took about 9 minutes.

### Results

Measured on 2026-12-11 with `node workspaces/sse/commands/measure.cjs`: Node.js 24.22.1, darwin
24.2.0 arm64, Apple M3 Max (16 cores, 64 GiB); `@leyyo/core` 2.0.181, `@leyyo/server` 2.0.90,
`@leyyo/server-node` 2.0.26, `@leyyo/common-http` 2.0.70; `@nestjs/core`, `@nestjs/common`,
`@nestjs/platform-express` and `@nestjs/platform-fastify` 12.6.3, Express 5.3.0, Fastify 5.12.8,
rxjs 7.8.2. 5 runs per row, the median and (the smallest to the largest). "Held" is the heap in
use plus the memory outside it after a collection (`/probe/memory`), "RSS" the resident set size
`ps` reports; both as growth over the value before the row. Every run is in
`results/sse-2026-12-11.json`. No row failed or timed out.

The machine was not idle during the run, and it had been under much heavier load in the hour
before: the load average of the last minute was about 7 at the start and about 10 at the end, on
16 cores, and that of the last 15 minutes was 46 at the start. The sides ran in this order:
Leyyo, Leyyo with the queue off, NestJS on Express, NestJS on Fastify. The counts (events made,
events a cut reader could still read, readers cut, producers that wait) and the limit that cut
were the same in all 5 runs of every row; the times of a cut differ by 0.07 s at most within a
row (about 0.2 s between the first and the last of 200 cuts); the memory is to be read with that
load in mind.

"Equal" below means that the ranges overlap. The RSS of Leyyo and of NestJS is equal in that
sense in every row, and its ranges are wide for one reason: a process keeps the pages of its
first run, so the largest value of every RSS range is the first of the 5 runs in the fresh
process and the later runs grow less over it. The largest value says what the process took from
the system; the median does not.

The held memory is sampled, each sample after a collection: a cut that comes before the first
sample (250 ms) is over by then, and the peak of that row is what was still held afterwards.
That is so for Leyyo's queue limit (0.2 s); the pending limit of NestJS (0.4 s) has one sample
before it.

The command ran before on 2026-12-10, on `@leyyo/core` 2.0.175 and `@leyyo/server` 2.0.86, which
pulled every event stream and had no `source: 'push'`; that run had three sides, looked for a
cut every 250 ms and had no "Cut by", no count of what a cut reader could still read and no
sampled peak for the 200 stalled readers. Where a number changed materially since then, the
older one is given as "was".

#### Readers that keep up: 200 readers, 300 events of 1024 bytes each, one every 20 ms

| Side            | Events received                 | Time                   | Held, peak                   | RSS, peak                      | Held afterwards              | Producers afterwards |
| --------------- | ------------------------------- | ---------------------- | ---------------------------- | ------------------------------ | ---------------------------- | -------------------- |
| Leyyo           | 60000 (60000 to 60000) of 60000 | 6.7 s (6.7 s to 6.8 s) | 7.3 MiB (7.1 MiB to 8.4 MiB) | 9.4 MiB (0.8 MiB to 94.3 MiB)  | 2.9 MiB (0.6 MiB to 3.5 MiB) | 0 (0 to 0)           |
| NestJS, Express | 60000 (60000 to 60000) of 60000 | 6.7 s (6.6 s to 6.7 s) | 5.6 MiB (5.5 MiB to 8.9 MiB) | 11.3 MiB (2.7 MiB to 44.2 MiB) | 1.6 MiB (0.5 MiB to 4.4 MiB) | 0 (0 to 0)           |
| NestJS, Fastify | 60000 (60000 to 60000) of 60000 | 6.7 s (6.6 s to 6.7 s) | 6.5 MiB (5.4 MiB to 8.7 MiB) | 20.0 MiB (1.8 MiB to 37.5 MiB) | 2.8 MiB (2.7 MiB to 3.1 MiB) | 0 (0 to 0)           |

- Equal: every reader got every event on all three, and no producer was left.
- The time is 6.7 s on all three for a feed that itself lasts 6 s. To the hundredth the ranges
  do not overlap: Leyyo took 6.74 s to 6.76 s, NestJS 6.63 s to 6.70 s (Express) and 6.63 s to
  6.71 s (Fastify); the medians are 0.06 s apart, under 1%. The command sees the end of the
  feeds in a loop of one memory probe and a wait of 500 ms, so a difference that small is under
  its own step: NestJS is lower by the ranges, and the row does not say that a reader waits
  longer on Leyyo. (In the earlier run the ranges overlapped.)
- Equal: what was held at the peak, 7.3 MiB on Leyyo, 5.6 MiB on Express and 6.5 MiB on Fastify;
  the ranges overlap (7.1 MiB to 8.4 MiB, 5.5 MiB to 8.9 MiB, 5.4 MiB to 8.7 MiB). The medians
  of NestJS are 1.7 MiB and 0.8 MiB lower, and its smallest runs about 1.7 MiB under the
  smallest of Leyyo.
- Equal: "Held afterwards", 2.9 MiB on Leyyo (0.6 MiB to 3.5 MiB), 1.6 MiB on Express (0.5 MiB
  to 4.4 MiB) and 2.8 MiB on Fastify (2.7 MiB to 3.1 MiB). The command looks every 500 ms
  whether the answer of every reader has ended and reads `/probe/memory` once, as soon as it
  sees that: the figure is taken at most about half a second after the last reader closed (one
  memory probe and one wait of 500 ms), on every side. It is the growth at that moment over the
  start of the run, not memory the server keeps: the command does not read a second time, so the
  file does not say what is held later.

#### One reader that stops reading: 3000 events of 16384 bytes (46.9 MiB), one every 1 ms, watched until it is cut (at most 75.0 s); then the reader reads what its connection still holds

| Side            | Events made until the cut or the end of the watch | Producer stopped | Cut by the server | Cut by            | Cut after              | Events the reader could still read | Held, peak                   | RSS, peak                     | Held after it left            |
| --------------- | ------------------------------------------------- | ---------------- | ----------------- | ----------------- | ---------------------- | ---------------------------------- | ---------------------------- | ----------------------------- | ----------------------------- |
| Leyyo           | 52 (52 to 52) of 3000                             | yes              | yes               | the stall limit   | 5.1 s (5.1 s to 5.1 s) | 48 (48 to 48)                      | 0.2 MiB (0.2 MiB to 0.9 MiB) | 0.5 MiB (0.2 MiB to 3.4 MiB)  | 0.1 MiB (0.1 MiB to 0.5 MiB)  |
| NestJS, Express | 338 (338 to 338) of 3000                          | yes              | yes               | the pending limit | 0.4 s (0.4 s to 0.5 s) | 48 (48 to 48)                      | 2.6 MiB (2.5 MiB to 5.7 MiB) | 0.8 MiB (0.2 MiB to 8.9 MiB)  | 0.0 MiB (0.0 MiB to 0.2 MiB)  |
| NestJS, Fastify | 338 (338 to 338) of 3000                          | yes              | yes               | the pending limit | 0.4 s (0.4 s to 0.4 s) | 48 (48 to 48)                      | 2.9 MiB (2.8 MiB to 5.8 MiB) | 0.6 MiB (0.0 MiB to 10.0 MiB) | 0.0 MiB (-0.0 MiB to 0.1 MiB) |

- NestJS cut the reader at its pending limit 0.4 s after the request, when its producer had made
  338 events (5.3 MiB); the other 2662 were not made, and that reader does not get them.
- Leyyo's producer made 52 events (0.8 MiB) and waited; the server cut the reader at its stall
  limit after 5.1 s, the default of `eventStreamWriteStallMs`. NestJS freed the connection about
  4.7 s earlier. Both times are those of the warning's arrival (was 5.3 s and 0.5 s in the
  earlier run, which looked for the cut every 250 ms; the limits are the same).
- Equal: what the cut reader could still read, 48 events (0.8 MiB, what its connection had
  taken) on all three. On Leyyo that is 48 of the 52 events made; on NestJS 48 of 338, the other
  290 waited on the server and went with the connection.
- Held at the peak: 0.2 MiB on Leyyo against 2.6 MiB (Express) and 2.9 MiB (Fastify); the ranges
  do not overlap, and the difference is about 2.5 MiB for one reader. The cut of NestJS has one
  sample before it, so what waited just before the drop (up to the 4M characters of the limit)
  may be higher than the table shows.
- Held after the reader left: 0.1 MiB on Leyyo, 0.0 MiB on both adapters of NestJS; equal with
  Express, and under 0.1 MiB over the range of Fastify.

#### Many readers that stop reading: 200 readers, 220 events of 16384 bytes each (3.4 MiB per reader, under the 4M characters of `@Sse()`); the held memory is sampled from the first connect until 5.0 s after the last event was made (the peak) and read once more at that moment (after the wait)

| Side            | Events made for the first reader | Producers that wait | Readers cut             | Cut by          | First cut after        | Last cut after         | Held, peak                         | Held per reader, peak        | Held after the wait                | RSS, peak                        | Held after they left          |
| --------------- | -------------------------------- | ------------------- | ----------------------- | --------------- | ---------------------- | ---------------------- | ---------------------------------- | ---------------------------- | ---------------------------------- | -------------------------------- | ----------------------------- |
| Leyyo           | 52 (52 to 52) of 220             | 200 (200 to 200)    | 200 (200 to 200) of 200 | the stall limit | 5.2 s (5.2 s to 5.3 s) | 5.4 s (5.4 s to 5.5 s) | 31.2 MiB (19.4 MiB to 32.7 MiB)    | 0.2 MiB (0.1 MiB to 0.2 MiB) | 0.1 MiB (-1.4 MiB to 1.5 MiB)      | 21.4 MiB (2.7 MiB to 175.4 MiB)  | 0.1 MiB (-1.4 MiB to 1.5 MiB) |
| NestJS, Express | 220 (220 to 220) of 220          | 0 (0 to 0)          | 0 (0 to 0) of 200       | –               | –                      | –                      | 549.4 MiB (549.0 MiB to 562.7 MiB) | 2.7 MiB (2.7 MiB to 2.8 MiB) | 544.6 MiB (542.3 MiB to 545.6 MiB) | 21.3 MiB (10.1 MiB to 791.0 MiB) | 0.2 MiB (-2.2 MiB to 1.3 MiB) |
| NestJS, Fastify | 220 (220 to 220) of 220          | 0 (0 to 0)          | 0 (0 to 0) of 200       | –               | –                      | –                      | 555.3 MiB (549.2 MiB to 561.7 MiB) | 2.8 MiB (2.7 MiB to 2.8 MiB) | 544.3 MiB (541.5 MiB to 545.3 MiB) | 20.7 MiB (9.2 MiB to 769.0 MiB)  | 0.1 MiB (-2.6 MiB to 1.3 MiB) |

- Leyyo: all 200 producers waited after 52 of their 220 events, and the server cut all 200
  readers at its stall limit, the first 5.2 s and the last 5.4 s after the first connect (the
  readers connect 50 at a time, within about 0.3 s). While the producers waited the process held
  31.2 MiB more at the sampled peak (19.4 MiB to 32.7 MiB; four of the five runs 30.4 MiB to
  32.7 MiB), 0.2 MiB per reader. The earlier run did not sample this; it read only after the
  cut.
- After the wait, 5 seconds after the last event was made and about a second after the cut,
  Leyyo held 0.1 MiB more than before the row (-1.4 MiB to 1.5 MiB), which is nothing per
  reader.
- NestJS: all 200 producers ran to their end, and the process held 549.4 MiB (Express) and 555.3
  MiB (Fastify) more at the peak, 2.7 MiB and 2.8 MiB per reader, and 544.6 MiB and 544.3 MiB
  after the wait, with no reader cut. That is about 520 MiB more than Leyyo at the peaks and
  about 544 MiB more after the wait, for 200 readers.
- The two results are not the same kind: the 200 readers of NestJS are still connected and get
  all 220 events when they read again (nvl-t944); the 200 readers of Leyyo are gone after 5
  seconds without a byte read and have to connect again. For a reader that pauses that long
  NestJS is ahead, for the memory of the server Leyyo is.
- One second after the readers left: equal, 0.1 MiB (Leyyo), 0.2 MiB (Express) and 0.1 MiB
  (Fastify) over the value before the row.
- RSS: equal by the ranges; the first run of each process grew by 175.4 MiB on Leyyo, 791.0 MiB
  on Express and 769.0 MiB on Fastify.

#### A reader slower than its feed: 1000 events of 16384 bytes, one every 1 ms; the reader takes at most 65536 bytes every 100 ms

| Side            | Events made                 | Events received             | Cut by the server | Cut by            | Cut after              | Time                      | Held, peak                   | RSS, peak                    |
| --------------- | --------------------------- | --------------------------- | ----------------- | ----------------- | ---------------------- | ------------------------- | ---------------------------- | ---------------------------- |
| Leyyo           | 1000 (1000 to 1000) of 1000 | 1000 (1000 to 1000) of 1000 | no                | –                 | –                      | 25.7 s (25.6 s to 25.8 s) | 0.5 MiB (0.4 MiB to 1.6 MiB) | 0.5 MiB (0.1 MiB to 9.3 MiB) |
| NestJS, Express | 354 (354 to 354) of 1000    | 66 (66 to 66) of 1000       | yes               | the pending limit | 0.4 s (0.4 s to 0.4 s) | 1.5 s (1.5 s to 1.6 s)    | 3.6 MiB (3.2 MiB to 5.9 MiB) | 1.2 MiB (0.0 MiB to 5.4 MiB) |
| NestJS, Fastify | 354 (354 to 354) of 1000    | 66 (66 to 66) of 1000       | yes               | the pending limit | 0.4 s (0.4 s to 0.4 s) | 1.6 s (1.6 s to 1.6 s)    | 3.6 MiB (2.9 MiB to 6.8 MiB) | 0.3 MiB (0.2 MiB to 8.4 MiB) |

- Leyyo delivered all 1000 events in 25.7 s, which is the reader's pace (64 KiB every 100 ms for
  15.6 MiB), and did not cut the reader; the process held 0.5 MiB more at the peak.
- NestJS cut the reader at its pending limit after 0.4 s, when its producer had made 354 events.
  The reader went on reading what its connection held: its answer ended after 1.5 s (Express)
  and 1.6 s (Fastify) with 66 events, and the other 934 of the 1000 did not reach it. ("Time" is
  the end of the reader's answer; the earlier run had no "Cut after" and gave only that.)
- Held at the peak: 3.6 MiB on both adapters of NestJS against 0.5 MiB on Leyyo; the ranges do
  not overlap, the difference is about 3 MiB.

#### One ticker for every reader, one reader stops reading: a burst of 3000 events of 16384 bytes (46.9 MiB), one every 1 ms, watched until the stalled reader is cut (at most 75.0 s); then the stalled reader reads what its connection still holds

| Side             | Events taken for the stalled reader | Events the other reader got | Stalled reader cut | Cut by            | Cut after              | Events the stalled reader could still read | Held, peak                      | RSS, peak                      | Held after both left         |
| ---------------- | ----------------------------------- | --------------------------- | ------------------ | ----------------- | ---------------------- | ------------------------------------------ | ------------------------------- | ------------------------------ | ---------------------------- |
| Leyyo            | 117 (117 to 117)                    | 3000 (3000 to 3000) of 3000 | yes                | the queue limit   | 0.2 s (0.1 s to 0.2 s) | 49 (49 to 49)                              | 0.6 MiB (0.5 MiB to 2.1 MiB)    | 0.2 MiB (0.0 MiB to 1.6 MiB)   | 0.5 MiB (0.2 MiB to 1.5 MiB) |
| Leyyo, queue off | 53 (53 to 53)                       | 3000 (3000 to 3000) of 3000 | yes                | the stall limit   | 5.1 s (5.1 s to 5.1 s) | 49 (49 to 49)                              | 49.3 MiB (49.0 MiB to 50.1 MiB) | 12.3 MiB (4.7 MiB to 70.3 MiB) | 0.2 MiB (0.2 MiB to 0.8 MiB) |
| NestJS, Express  | 339 (339 to 339)                    | 3000 (3000 to 3000) of 3000 | yes                | the pending limit | 0.4 s (0.4 s to 0.4 s) | 49 (49 to 49)                              | 3.4 MiB (3.2 MiB to 4.4 MiB)    | 0.9 MiB (0.0 MiB to 12.0 MiB)  | 2.0 MiB (1.6 MiB to 3.5 MiB) |
| NestJS, Fastify  | 339 (339 to 339)                    | 3000 (3000 to 3000) of 3000 | yes                | the pending limit | 0.4 s (0.4 s to 0.4 s) | 49 (49 to 49)                              | 3.1 MiB (2.8 MiB to 4.2 MiB)    | 0.1 MiB (0.0 MiB to 15.1 MiB)  | 1.8 MiB (0.5 MiB to 3.0 MiB) |

"Events taken" counts the one small event that brings the head of the answer before the burst.

- Equal: the reader that reads got all 3000 events on all four.
- Equal: the stalled reader could still read 49 events on all four, what its connection had
  taken; what waited for it on the server went with the connection (68 of the 117 events on
  Leyyo, 290 of the 339 on NestJS).
- Leyyo, the route with `source: 'push'` as the sample has it: the server cut the stalled reader
  at its queue limit 0.14 s to 0.16 s after the burst began (0.2 s in the table), when it had
  taken 117 events for it: the 1 MiB of `eventStreamMaxQueuedBytes` waited in its queue. The
  process held 0.6 MiB more at the sampled peak (0.5 MiB to 2.1 MiB); the cut comes before the
  first sample, so this is what was held after it, and the 1 MiB that waited at the cut is not
  in the table. (Was, on 2.0.86, which had no such option: 48.6 MiB, 46.8 MiB to 49.7 MiB, until
  the stall limit cut the reader after 5.3 s.)
- NestJS cut the stalled reader at its pending limit after 0.4 s, when 339 events were taken for
  it, and held 3.4 MiB (Express) and 3.1 MiB (Fastify) more at the sampled peak; one sample
  comes before the cut, so up to the 4M characters of the limit may have waited.
- Leyyo against NestJS, each as the sample writes it: Leyyo cut about 0.25 s sooner and held 2.5
  MiB to 2.8 MiB less at the sampled peak; the ranges do not overlap in either (0.5 MiB to 2.1
  MiB against 3.2 MiB to 4.4 MiB and 2.8 MiB to 4.2 MiB). Both amounts are small for one reader;
  by the limits themselves it is 1 MiB against 4M characters per stalled reader.
- Leyyo with the queue off: the generator took 53 events and waited, and the queue of `on()` in
  front of it kept the rest of the burst: the process held 49.3 MiB more at the peak (49.0 MiB
  to 50.1 MiB; the burst is 46.9 MiB) until the stall limit cut the reader after 5.1 s. The
  limit of 5 seconds bounds the time, not the amount: the burst lasts 3 seconds, so all of it
  was in the queue before the cut. That is about 46 MiB more than NestJS and about 49 MiB more
  than Leyyo with its queue, for one stalled reader, for 5 seconds. A push source on a route
  without `source: 'push'` is pulled the same way; that route is not in the sample and not run.
- Held after both readers left: 0.5 MiB on Leyyo (0.2 MiB with the queue off), 2.0 MiB on
  Express and 1.8 MiB on Fastify. Leyyo's range (0.2 MiB to 1.5 MiB) overlaps Fastify's (0.5 MiB
  to 3.0 MiB) and ends 0.1 MiB under Express's (1.6 MiB to 3.5 MiB): equal with Fastify, about
  1.5 MiB lower than Express by the medians.
- RSS: Leyyo and NestJS equal by the ranges; with the queue off the process grew by 12.3 MiB
  (4.7 MiB to 70.3 MiB), above every run of Leyyo with its queue.

Express and the Fastify adapter gave the same counts in every row, and their times and memory
are equal.

### What the numbers do not say

- The loopback interface of one machine: the buffers of the kernel took about 1 MiB per
  connection here before a write waited. On another system, or with a proxy in between, that
  amount differs, and with it how many events a producer makes before it waits or its reader is
  dropped.
- No throughput and no latency of an event: the feeds are paced by a timer (one event every
  millisecond at most), not by what a server can write.
- "Held" is read after a forced collection; a process without `--expose-gc` holds garbage
  longer, and its RSS does not come back when the heap does.
- The peak is a sample every 250 ms: what is held for less than that (the queue of Leyyo's push
  route just before its cut, the pending events of NestJS just before its drop) is bounded by
  the limits, 1 MiB and 4M characters per reader, and not seen whole in the tables.
- One stalled reader on the shared ticker: what many stalled readers of a push source hold
  together (up to their limit each, on both sides) is not in this run.
- One event size for the stalled rows (16 KiB) and a text of one character repeated; the limit
  of NestJS counts characters, so events with multi-byte text hold more bytes per character.
- The reader is not a browser: no `EventSource`, no reconnect, no HTTP/2.

## Where NestJS is ahead or equal

The facts with an nvl-t id are of the suite, the measured numbers of the run of 2026-12-11 (see
"Results"); both on `@leyyo/server` 2.0.90.

- **A source that cannot be paused: ahead in what is written and in what forgetting costs;
  behind in the numbers once Leyyo's route has its option.** A reader that stops reading a
  shared ticker is dropped by NestJS once 4M characters wait for it, with nothing written
  (nvl-t948). On the Leyyo side the route has to say `source: 'push'`; with it the server cuts
  the reader once 1 MiB waits (nvl-t942). Without it, or with the queue turned off, the
  generator waits but the queue of `on()` in front of it does not (nvl-t989). Measured with the
  defaults and a burst of 46.9 MiB, one stalled reader:
  - Who cuts sooner: Leyyo with the option after 0.2 s (0.14 s to 0.16 s), NestJS after 0.4 s on
    both adapters, Leyyo with the queue off after 5.1 s.
  - Who holds less: 0.6 MiB at the sampled peak on Leyyo with the option, 3.4 MiB (Express) and
    3.1 MiB (Fastify) on NestJS, 49.3 MiB on Leyyo with the queue off. Between the first two the
    ranges do not overlap and the difference is about 2.5 MiB; both cuts come within two
    samples, so the limits say it better: 1 MiB against 4M characters per stalled reader.
  - What it costs to get there: one option on the route on Leyyo, nothing on NestJS. The queue
    off shows what the missing bound costs: about 46 MiB more than NestJS for 5 seconds, with a
    warning that names no amount (finding 11). That was Leyyo's only behaviour up to
    `@leyyo/server` 2.0.87 (finding 4).
  - Equal: the stalled reader could still read 49 events on every side, and the reader that
    reads got all 3000.
  - In sum: NestJS is ahead for the developer who writes nothing, and by about 46 MiB where the
    option is missing; Leyyo is ahead by about 0.25 s and about 2.5 MiB per stalled reader where
    the option is there, both small in absolute terms.
- **Equal: the head of the answer comes at once** (nvl-t939, nvl-t946). Since `@leyyo/server`
  2.0.162 a Leyyo answer starts with an `: open` comment, which every reader ignores; before,
  the head came with the first event, or the keep-alive comment after 15 seconds.
- **Ahead: a reader that leaves stops an operator pipeline with nothing written** (nvl-t946);
  Leyyo's generator has to take `ctx.signal` in its waits (nvl-t939), and one that does not is
  left in its wait (nvl-t940). The forgotten forms differ the other way: Leyyo's stops at the
  end of its wait and is warned of, the observable without a teardown runs on with no line
  (nvl-t946).
- **Ahead for a reader that reads nothing on a fast feed: it is dropped as soon as 4M characters
  wait** (nvl-t945), where Leyyo keeps the connection and the paused producer for
  `eventStreamWriteStallMs`, 5 seconds by default (nvl-t938): measured, 0.4 s against 5.1 s.
  NestJS holds more for that reader meanwhile, 2.6 MiB (Express) and 2.9 MiB (Fastify) against
  0.2 MiB at the peak. The same rule is behind for a reader that is only slow, or that pauses on
  a fast feed: it is dropped and loses the rest (nvl-t945), where a pulled route of Leyyo
  delivers every event at the reader's pace (nvl-t937): measured, the reader that takes 64 KiB
  every 100 ms was cut after 0.4 s and had 66 of 1000 events when its answer ended, and got all
  1000 in 25.7 s from Leyyo.
- **Ahead for a reader that pauses longer than Leyyo's stall limit on a feed under 4M
  characters: it is kept**, and gets every event when it reads again (nvl-t944, asserted for 4
  seconds). Measured, 5 seconds after the last event: none of the 200 readers cut, where Leyyo
  had cut all 200 (5.2 s to 5.4 s after the first connect). The memory is the other way, and by
  much more: 549.4 MiB (Express) and 555.3 MiB (Fastify) held at the peak against 31.2 MiB on
  Leyyo while its producers waited, and 544.6 MiB and 544.3 MiB against 0.1 MiB after the wait,
  which the command reads after Leyyo's cut.
- **Equal: 200 readers that keep up, in memory**: 5.6 MiB (Express) and 6.5 MiB (Fastify)
  against 7.3 MiB held at the peak, and 1.6 MiB and 2.8 MiB against 2.9 MiB when the last reader
  had ended (read at most about half a second after it); the ranges overlap in both, the medians
  of NestJS are lower at the peak by 1.7 MiB and 0.8 MiB. **In time NestJS is lower by 0.06 s**
  of 6.7 s (under 1%; 6.63 s to 6.71 s against 6.74 s to 6.76 s, ranges that do not overlap),
  which is under the step of the command's loop. NestJS was ahead in all three columns in the
  run on `@leyyo/server` 2.0.82 (findings 8 and 9).
- **Equal: the memory of 200 stalled readers one second after they left**: 0.1 MiB (Leyyo), 0.2
  MiB (Express) and 0.1 MiB (Fastify) over the value before the row (finding 7).
- **Equal: readers that keep up** get every event in order with its id and name (nvl-t935,
  nvl-t943), one reader or 100 (nvl-t941, nvl-t947); measured with 200 readers, 60000 of 60000
  events on all three.
- **Equal: the RSS** of Leyyo and NestJS in every row of the command (the ranges overlap), and
  what is held after one stalled reader left (within 0.1 MiB). After the two readers of the
  shared ticker left Leyyo is equal with Fastify (0.5 MiB against 1.8 MiB, ranges that overlap)
  and 0.1 MiB under the range of Express (2.0 MiB).
- **Equal: a finished feed writes nothing**, on both sides (nvl-t935, nvl-t943). Leyyo's process
  writes no line on stdout or stderr since `@leyyo/server` 2.0.80 (2.0.79 printed a
  `MaxListenersExceededWarning` of Node.js on stderr for every stream answer, and the versions
  before it a `warn` line; finding 1). The Leyyo test asserts that the output is empty, the
  NestJS one that it has no `WARN` or `ERROR` line.
- **Equal: one warning per cut reader** (nvl-t938, nvl-t942, nvl-t945). Leyyo's names the route,
  the correlation id of the call and the limit that acted, and on a push route the amount that
  waited (nvl-t942, nvl-t990); the NestJS one the amount that waited and its limit. Since
  `@leyyo/server` 2.0.92 Leyyo's stall warning also names the source of the stream and, where
  the server counted nothing, a hint instead of an amount (nvl-t938, nvl-t989). The NestJS
  warning needs none: `@Sse()` counts what waits for every reader, so its line always has the
  amount; with Leyyo's queue off, or the option forgotten, the line still has no amount.
- **Equal: what waited for a cut reader is lost** (nvl-t942, nvl-t990, nvl-t945): both servers
  drop the queued events with the connection, and the reader has what its socket had taken;
  measured, 48 events of a feed of its own and 49 of the shared ticker on every side.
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
2. **The head of an event stream was written with its first chunk** (nvl-t939). A feed whose
   first event came after 4 seconds answered its status and headers after 4 seconds, where
   NestJS answers them at once (nvl-t946). Fixed in `@leyyo/server` 2.0.162: the answer starts
   with an `: open` comment (or `retry:`, when `retryMs` is set), so the head goes out at once.
3. **A producer that is still in its wait when the keep-alive comes is warned of twice**
   (nvl-t940): `a stream source did not stop in time; the stream ended without it` one second
   after the reader left and again about 15 seconds later, for the same call (the same
   `contextId`); the second line carries `"error.type":"leyyo.http.ClientGoneError"`, the first
   does not. A producer whose wait ended before that is warned of once (nvl-t940).
4. Changed in `@leyyo/server` 2.0.90: **a source that cannot be paused is bounded by the server
   when its route says `source: 'push'`** (nvl-t942): the events are read ahead into a queue
   counted in bytes and a reader more than `eventStreamMaxQueuedBytes` behind (1 MiB) is cut at
   once, with a warning that names the limit and the amount. Measured with the defaults and a
   burst of 46.9 MiB: the stalled reader was cut after 0.2 s with 0.6 MiB held at the sampled
   peak (0.5 MiB to 2.1 MiB), where NestJS cut it after 0.4 s with 3.4 MiB and 3.1 MiB. Was, up
   to 2.0.87: not bounded; a team that bridged an emitter with `on()` got no bound and no
   warning until the stall limit (measured on 2.0.86: 48.6 MiB more for 5.3 s). The limit of 5
   seconds bounds the time, not the amount: a burst shorter than the limit (3 seconds here) is
   whole in the queue before the cut. A route without the option, or a server with the queue
   turned off, still does that (nvl-t989; measured with the queue off: 49.3 MiB more, 49.0 MiB
   to 50.1 MiB, for 5.1 s). In between, 2.0.88 and 2.0.89 read every event stream ahead, also
   one whose generator could wait: a reader that paused 0.7 seconds on a fast feed of its own
   was cut and lost the rest. 2.0.90 withdrew that default; such a feed is pulled again
   (nvl-t936, nvl-t937).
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
   process held 0.1 MiB more than before them** (-1.4 MiB to 1.5 MiB in the 5 runs; the row
   "Many readers that stop reading" of the command), as NestJS did. Was, on 2.0.78: 20.4 MiB.
   The server cuts those readers after 5 seconds, before they leave; what the command reads
   about a second after that cut is 0.1 MiB too (-1.4 MiB to 1.5 MiB; was 24.2 MiB on 2.0.82).
   While their producers wait, before the cut, the process held 31.2 MiB more at the sampled
   peak (19.4 MiB to 32.7 MiB), 0.2 MiB per reader, against 2.7 MiB and 2.8 MiB per reader on
   NestJS. Readers that leave while their producers still wait (a stall shorter than the limit)
   are not in this run, and no test asserts the memory after them.
8. No longer seen since `@leyyo/server` 2.0.86: **200 readers that keep up hold as much while
   they read as on NestJS**, 7.3 MiB (7.1 MiB to 8.4 MiB) against 5.6 MiB (5.5 MiB to 8.9 MiB)
   and 6.5 MiB (5.4 MiB to 8.7 MiB) at the peak, with ranges that overlap (the row "Readers that
   keep up"); the medians of NestJS are 1.7 MiB and 0.8 MiB lower. Was, on 2.0.82: 11.3 MiB
   against 6.7 MiB and 6.4 MiB, about 24 KiB more per reader.
9. No longer seen since `@leyyo/server` 2.0.86: **when the last of 200 readers that kept up had
   ended, the process held 2.9 MiB more than before them** (0.6 MiB to 3.5 MiB; the row "Readers
   that keep up"), against 1.6 MiB (0.5 MiB to 4.4 MiB) on Express and 2.8 MiB (2.7 MiB to 3.1
   MiB) on Fastify, with ranges that overlap. Was, on 2.0.82: 3.9 MiB (3.8 MiB to 4.6 MiB)
   against 2.3 MiB and 2.2 MiB. The command reads this once, at most about half a second after
   the last reader closed (one memory probe and one wait of 500 ms), and each of the 5 runs is
   the growth over its own start: on either side the figure is what is held at that moment, and
   the file does not say what is held later.
10. **A push reader that is cut does not get what was queued for it** (nvl-t942, nvl-t990):
    the connection is destroyed with the queue, so the reader has the events its socket had
    taken (49 of the 117 the server took here) and not the 1 MiB that waited. As documented
    ("The queued events are dropped with the socket; the client connects again with
    `Last-Event-ID`"); the NestJS drop loses what waited the same way (nvl-t945).
11. Fixed in `@leyyo/server` 2.0.92: **the warning of a stalled event stream names its source
    and, where the server cannot see what waits, says where to look** (nvl-t938, nvl-t941,
    nvl-t989, nvl-t990). With the queue turned off the line of a stalled push reader is
    `{"eventStreamWriteStallMs":3000,"eventSource":"push","hint":"…","bufferedBytes":…}`, the hint
    saying that the events wait in the handler without a bound until the cut and naming
    `SERVER_EVENT_STREAM_MAX_QUEUED_BYTES` (the texts are in "What is logged")
    (nvl-t989); the line of a pulled stream has `"eventSource":"pull"` and a hint that a handler
    that keeps events of its own (a shared ticker, a subscription) belongs in `source: "push"`
    (nvl-t938; on 2.0.92 all 40 lines of nvl-t941, since 2.0.98 the first stalled stream of
    each pulled route only); a push stream with the queue on has
    `"queuedBytes":…,"eventSource":"push"` and no hint (nvl-t990). Was, up to 2.0.91:
    `{"eventStreamWriteStallMs":3000,"bufferedBytes":65756}` with the queue off, while 1448
    events (over 23 MiB) waited inside the handler, and a route that should be `push` and was
    not looked the same in the log. What stays: the line has no amount with the queue off or
    the option missing, since the server cannot count what waits inside the handler
    (`bufferedBytes` is the socket's); the hint says so. The hint of a pulled stream is on
    the first stalled event stream of each pulled route, also one whose handler keeps nothing
    (the feed of nvl-t938); later ones of the route say `"eventSource":"pull"` alone
    (nvl-t941). Fixed in 2.0.98: on 2.0.93 to 2.0.97 the hint was said once per process, so a
    route that lacks `source: "push"` and stalled after another pulled stream did was not
    told; now it is, on its first stalled stream (nvl-t941).

## Left as it is, on purpose

- **A stream is pulled unless the route says `source: 'push'`.** A pulled generator makes the next
  event only when the reader took the last one, so a stalled reader holds what its socket took
  and nothing more (0.2 MiB here). A source that cannot wait is declared on the route, and the
  server then bounds what waits for each reader (1 MiB by default). A route that keeps a queue of
  its own without saying so (the `on()` of `node:events` in a generator) is not seen by the
  server; the warning of the cut names `source: 'push'` (nvl-t938, nvl-t989).
- **A reader that reads nothing is cut after 5 seconds, not after an amount.** On a pulled stream
  nothing waits for it, so the cut is by time, `eventStreamWriteStallMs` (5000 by default), which
  leaves a slow mobile reader time to catch up; NestJS cuts by the 4M characters waiting for it,
  0.4 s here.
- **A wait inside the generator takes `ctx.signal`.** The server ends the generator when the
  reader leaves (`return()`); a wait on its own I/O cannot be ended from outside without the
  signal, as with `fetch` or `setTimeout` of `node:timers/promises` (nvl-t939).

## Not measured

- **A reader slower than its feed, in the suite.** The command measures it (the row "A reader
  slower than its feed": Leyyo delivered all 1000 events at the reader's pace, NestJS cut the
  reader, which had 66), but no test asserts it; nor a reader that reads slowly from a push
  route, which Leyyo documents as cut once it is 1 MiB behind.
- **A push route without the option on 2.0.90**: the sample's shared ticker has it; nvl-t989 and
  the side "Leyyo, queue off" of the command turn the queue off instead.
- **Many stalled readers of a push source**: the command stalls one reader of the shared ticker.
- **What Leyyo holds after readers that leave before its stall limit cuts them** (finding 7),
  and what it holds later than the moment 200 readers that kept up ended (finding 9). What it
  holds while 200 stalled readers are still connected is a sampled peak (every 250 ms), not a
  curve.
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
