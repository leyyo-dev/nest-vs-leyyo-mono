# A slow client (slowloris)

The catalog of the Velo bike shop has 100 000 parts. A client asks for it, or places an order,
and is slow on purpose: it sends its headers one line a second and never the last one, it sends
its body one byte a second, it asks for the catalog and reads nothing of the answer, or it just
keeps its connection open. How long is such a connection kept, how many of them does a process
hold, are normal requests still answered meanwhile, what does each side set when the developer
names nothing, and what does it take to tighten it (nvl-60)? Each side is one application, built
with its own compiler settings and started from `dist/` as a real process. Every slow connection
goes to 127.0.0.1, to a process the suite or the command started itself, never to another host.

```sh
npm test -w @leyyo/nest-vs-leyyo-slow-client                 # the facts, about 35 s
node workspaces/slow-client/commands/measure.cjs             # the times and the memory, about 26 minutes
node workspaces/slow-client/commands/measure.cjs --quick     # the same steps in about 4 minutes, to see it work
```

It needs no container and writes no file but its result. Three servers are compared: Leyyo on
`@leyyo/server-node`, NestJS on the Express adapter (its default), and NestJS on the Fastify
adapter as the community row.

Tested (2026-12-10): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/core`, `@nestjs/common`,
`@nestjs/platform-express` (Express 5.3.0) and `@nestjs/platform-fastify` (Fastify 5.12.8)
12.6.3, class-validator 0.15.1, class-transformer 0.5.1; `@leyyo/core` 2.0.175, `@leyyo/server`
2.0.86 on `@leyyo/server-node` 2.0.25, `@leyyo/common-http` 2.0.67, `@leyyo/security` 2.0.34.
The suite ran again the same day with `@leyyo/core` 2.0.180, `@leyyo/server` 2.0.87 and
`@leyyo/common-http` 2.0.69, with the route `GET /parts/labeled` added to both applications
(nvl-t987, nvl-t988); that route is not measured yet.

The neighbours of this topic: `workspaces/abort` is the client that leaves (here it stays),
`workspaces/upload` has a connection left open after a form far past its limit (nvl-t805),
`workspaces/shutdown` is the keep-alive connection at a SIGTERM (A28, samples-t19), and
`workspaces/input` is the body that is too large or too deep (nvl-t216, nvl-t217). None of them
is measured again here.

## The clients

| The client          | What it does                                                                                                                     |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| silent              | connects and sends nothing                                                                                                       |
| slow headers        | `GET /parts/top HTTP/1.1`, `Host`, then one more header line every half second (suite) or second (command), never the empty line |
| slow body           | the headers of `POST /orders` with `Content-Length: 4000`, the start of a JSON body, then one byte every half second or second   |
| idle keep-alive     | one whole `GET /parts/top`, its answer read, then nothing                                                                        |
| stream non-reader   | `GET /parts/feed`, the catalog as a stream (NDJSON, 11 MB); it reads nothing                                                     |
| buffered non-reader | `GET /parts`, the catalog as one JSON answer of 11 MB; it reads nothing                                                          |

The answer of 11 MB is larger than what the socket buffers of a connection take on the test
machine (up to 4 MB each way on macOS), so the rest of it stays in the process while the client
does not read. A client that does not read does not see its connection closed, so for the two
non-readers the server is asked how many connections it holds (`GET /probe/server`,
`server.getConnections`).

## What each server is set to

Read from the running `node:http` server of each application.

| Limit of `node:http`                          | Leyyo (nvl-t919)                                              | NestJS, Express (nvl-t924) | NestJS, Fastify (nvl-t929) |
| --------------------------------------------- | ------------------------------------------------------------- | -------------------------- | -------------------------- |
| `headersTimeout`, the headers of a request    | 60 s, set by Leyyo                                            | 60 s, Node's default       | 60 s, Node's default       |
| `requestTimeout`, the whole request           | 300 s, set by Leyyo                                           | 300 s, Node's default      | **none**: Fastify sets `0` |
| `keepAliveTimeout`, an idle connection        | 72 s, set by Leyyo                                            | 5 s, Node's default        | 72 s, set by Fastify       |
| `timeout`, a socket without a byte either way | none                                                          | none                       | none                       |
| the check of the first two                    | every 15 s, set by Leyyo: a quarter of the smaller limit      | every 30 s, Node's default | every 30 s, Node's default |
| `maxConnections`                              | none; an option of `.http(...)` (nvl-t920)                    | none                       | none                       |
| a streamed answer nobody reads                | 60 s (`streamWriteStallMs`)                                   | no limit                   | no limit                   |
| a whole answer nobody reads                   | the same 60 s (run with 2 s, nvl-t922; 60.5 s in the command) | no limit                   | no limit                   |

Leyyo's three values are options of `.http(...)` with defaults of their own
(`headersTimeoutMs`, `requestTimeoutMs`, `keepAliveTimeoutMs`), the same on its Express and
Fastify providers by its README (not run here). NestJS sets none and has no option for them:
the Express adapter runs with what Node.js gives a new server, the Fastify adapter with what
Fastify gives it. Two of Node's values are the same number as Leyyo's; the idle connection
differs (5 s against 72 s), and Fastify turns the limit of the whole request off. Leyyo also
sets how often Node.js looks for a request past the first two: a quarter of the smaller one, from
250 ms to 30 s, so 15 s here (`timeoutCheckMs` of `.http(...)` names another); both NestJS
adapters keep Node's 30 s.

## How long a slow connection is kept, with the defaults

What the suite asserts, without the clock: after 8 s every slow client is still held on all
three, and a normal request is answered meanwhile; only the idle connection of the Express
adapter is closed by then (nvl-t919, nvl-t924, nvl-t929). Nothing is logged at `warn` or above
meanwhile, with one exception the Leyyo test allows and reads: a line of the watch of the event
loop that names `GET /parts`, which comes only when the machine is busy (finding 12). The times,
from the command:

| The client                                | Leyyo                                                                  | NestJS, Express                                                             | NestJS, Fastify                                                             |
| ----------------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| connects and sends nothing                | cut after 74.9 s, 408 leyyo.http.RequestTooSlowError with a JSON body  | cut after 89.9 s, 408 Request Timeout, no body                              | cut after 90 s, 408 Request Timeout with a JSON body                        |
| headers, one line a second, never the end | cut after 74.9 s, 408 leyyo.http.RequestTooSlowError with a JSON body  | cut after 89.9 s, 408 Request Timeout, no body                              | cut after 90 s, 408 Request Timeout with a JSON body                        |
| a body of 4000 bytes, one byte a second   | cut after 315 s, 408 leyyo.http.RequestTooSlowError with a JSON body   | cut after 329.9 s, 408 Request Timeout, no body                             | still open after 400.2 s                                                    |
| one request answered, then idle           | cut after 73 s, after its 200 OK                                       | cut after 6 s, after its 200 OK                                             | cut after 73 s, after its 200 OK                                            |
| reads nothing of the streamed catalog     | cut after 60.4 s; 0 of 3 get the whole answer when they read after all | still held after 150.2 s; the whole answer is there when it reads after all | still held after 150.3 s; the whole answer is there when it reads after all |
| reads nothing of the 11 MB answer         | cut after 60.5 s; 0 of 3 get the whole answer when they read after all | still held after 150.2 s; the whole answer is there when it reads after all | still held after 150.3 s; the whole answer is there when it reads after all |

3 connection(s) of each kind at once on one process; watched for 400 s, the clients that do not read for 150 s each.

The senders are timed by the client, the two clients that do not read by asking the server
twice a second, so their times are good to about a second. The three connections of a kind were
opened together and were cut together.

- **Silent and slow headers**: cut after 74.9 s on Leyyo and after 89.9 to 90 s on the NestJS
  adapters, not after the 60 s of `headersTimeout`: the limit, then the next check, which Leyyo
  runs every 15 s and Node.js every 30 s. The limit is the same; Leyyo cuts 15 s sooner.
- **A slow body**: cut after 315 s on Leyyo and after 329.9 s on the Express adapter, the 300 s
  and the next check; again 15 s apart. On the Fastify adapter all three were still open when
  the watch ended after 400 s.
- **An idle connection**: cut after 6 s on the Express adapter, after 73 s on Leyyo and on the
  Fastify adapter.
- **What the client gets**: Leyyo's `408 leyyo.http.RequestTooSlowError` with a JSON body, Node's
  bare `408 Request Timeout` on the Express adapter, a 408 with a JSON body on the Fastify
  adapter. Leyyo logged one warning for each of its nine cuts, the NestJS adapters nothing.
- **A streamed answer nobody reads**: Leyyo cut all three after 60.4 s and logged one warning for
  each; a client that reads after all then gets 0.8 MB of the 11.2 MB. Both NestJS adapters still
  held all three after 150 s, and the whole answer was there for a client that read after all.
- **A whole answer nobody reads**: Leyyo cut all three after 60.5 s, by the same limit, and
  logged one warning for each; a client that reads after all then gets 1.8 to 2.8 MB of the
  11.2 MB. Both NestJS adapters still held all three after 150 s, and the whole answer was there
  for a client that read after all.

## How many connections a process holds, and what they cost

What the suite asserts: 300 connections that send their headers slowly are all held at once on
each of the three, the server counts 300, a normal request is answered meanwhile, nothing is
logged at `warn` or above, and the count is back at 0 once the clients leave (nvl-t920, nvl-t925,
nvl-t930). No server refuses a connection when no limit is named. Leyyo has the limit as an
option: with `.http({ maxConnections: 100 })` it holds 100 and closes every further connection
as it comes, without a byte, a normal request among them, logs one warning for the first of
them (`connections past maxConnections were closed`, with `maxConnections` and `dropped: 1`;
none for the 20 that follow within its minute), and answers again once one of the 100 left
(nvl-t920). On NestJS the same is a property set by hand on the
server (not run). The numbers for 5000 connections and for 20 clients that do not read, from the
command:

| The client                                | Server          | Held at once | RSS at the start          | RSS before                | RSS with them             | RSS per connection     | in buffers (`arrayBuffers`) | `GET /parts/top` before, median | meanwhile, median      | meanwhile, slowest     | failed |
| ----------------------------------------- | --------------- | ------------ | ------------------------- | ------------------------- | ------------------------- | ---------------------- | --------------------------- | ------------------------------- | ---------------------- | ---------------------- | ------ |
| headers, one line a second, never the end | Leyyo           | 5000 of 5000 | 108.9 MB (108.4 to 112.4) | 357.6 MB (293.1 to 357.6) | 403.6 MB (334.2 to 406.9) | 9.4 kB (8.4 to 10.1)   | 10.9 MB                     | 0.4 ms (0.39 to 0.41)           | 0.43 ms (0.32 to 0.49) | 2.18 ms (1.68 to 3.49) | 0      |
| headers, one line a second, never the end | NestJS, Express | 5000 of 5000 | 117.9 MB (114.8 to 119.3) | 234.6 MB (233.6 to 240.1) | 285.9 MB (283.5 to 286.4) | 10.5 kB (8.9 to 10.8)  | 11 MB                       | 0.25 ms (0.17 to 0.27)          | 0.29 ms (0.28 to 0.29) | 1.72 ms (0.89 to 3.24) | 0      |
| headers, one line a second, never the end | NestJS, Fastify | 5000 of 5000 | 123.1 MB (122 to 124.3)   | 250.5 MB (248.7 to 251.9) | 297 MB (296.6 to 298.6)   | 9.6 kB (9.5 to 9.8)    | 0.3 MB                      | 0.24 ms (0.22 to 0.25)          | 0.2 ms (0.19 to 0.27)  | 0.9 ms (0.77 to 3.24)  | 0      |
| connects and sends nothing                | Leyyo           | 5000 of 5000 | 107.3 MB (106.6 to 109.6) | 359.2 MB (289.8 to 361.7) | 409.4 MB (335.3 to 413.3) | 9.8 kB (9.3 to 11.1)   | 10.9 MB                     | 0.41 ms (0.38 to 0.43)          | 0.47 ms (0.23 to 0.51) | 2.38 ms (1.21 to 3.11) | 0      |
| connects and sends nothing                | NestJS, Express | 5000 of 5000 | 117.6 MB (116.4 to 119.3) | 234.5 MB (233.2 to 240)   | 286.3 MB (285.8 to 288)   | 10.6 kB (9.4 to 11.2)  | 11 MB                       | 0.27 ms (0.27 to 0.33)          | 0.21 ms (0.2 to 0.24)  | 1.48 ms (0.92 to 1.63) | 0      |
| connects and sends nothing                | NestJS, Fastify | 5000 of 5000 | 122.6 MB (122 to 122.6)   | 250.6 MB (227.8 to 250.8) | 299 MB (272.7 to 301.6)   | 9.9 kB (9.2 to 10.4)   | 0.3 MB                      | 0.27 ms (0.24 to 0.31)          | 0.25 ms (0.22 to 0.31) | 1.52 ms (0.57 to 2.38) | 0      |
| reads nothing of the streamed catalog     | Leyyo           | 20 of 20     | 106.2 MB (105.3 to 107.6) | 285.3 MB (284 to 356.8)   | 289.6 MB (288.4 to 461.6) | 0.3 MB (0.2 to 5.2)    | 14.7 MB                     | 0.37 ms (0.33 to 0.45)          | 0.37 ms (0.35 to 0.56) | 2.27 ms (2.15 to 2.28) | 0      |
| reads nothing of the streamed catalog     | NestJS, Express | 20 of 20     | 117.2 MB (117.2 to 117.8) | 217.5 MB (213.5 to 234.8) | 223.7 MB (218.9 to 313.8) | 0.3 MB (0.3 to 4)      | 14.7 MB                     | 0.27 ms (0.24 to 0.34)          | 0.24 ms (0.24 to 0.27) | 1.02 ms (0.87 to 1.04) | 0      |
| reads nothing of the streamed catalog     | NestJS, Fastify | 20 of 20     | 122.8 MB (122.1 to 123.9) | 249.1 MB (248.6 to 251)   | 328.5 MB (324.5 to 331.3) | 4 MB (3.8 to 4)        | 4 MB                        | 0.28 ms (0.26 to 0.36)          | 0.27 ms (0.27 to 0.34) | 1.18 ms (0.81 to 2.24) | 0      |
| reads nothing of the 11 MB answer         | Leyyo           | 20 of 20     | 108.5 MB (106.8 to 109.3) | 360.8 MB (283.5 to 367.5) | 773.6 MB (714.6 to 798.3) | 21.5 MB (20.6 to 21.6) | 213.5 MB                    | 0.3 ms (0.29 to 0.48)           | 0.28 ms (0.27 to 0.3)  | 1.56 ms (1.24 to 1.65) | 0      |
| reads nothing of the 11 MB answer         | NestJS, Express | 20 of 20     | 117.7 MB (116.8 to 118.8) | 233.2 MB (231.8 to 234.5) | 583 MB (546.1 to 608.1)   | 17.5 MB (15.7 to 18.7) | 213.6 MB                    | 0.32 ms (0.26 to 0.35)          | 0.28 ms (0.27 to 0.28) | 2.07 ms (1.92 to 6.02) | 0      |
| reads nothing of the 11 MB answer         | NestJS, Fastify | 20 of 20     | 125.6 MB (124.4 to 126.4) | 254.8 MB (251 to 255.3)   | 688.4 MB (677.5 to 747.4) | 21.7 MB (21.1 to 24.8) | 640.2 MB                    | 0.2 ms (0.19 to 0.23)           | 0.19 ms (0.18 to 0.23) | 0.69 ms (0.58 to 1.21) | 0      |

Median of 3 run(s), lowest to highest in brackets; each run a fresh process; 100 normal requests one after another, each on a new connection; RSS read with `ps`, the buffers from `process.memoryUsage()` of the application.

Each column is the median of its own three values, so "RSS with them" less "RSS before" is not
exactly the per-connection column times the connections. "RSS at the start" is read right after
the process listens; "RSS before" after the catalog was read once as a whole answer and once as
a stream (see the method).

- **Held**: 5000 of 5000 on all three, in every run, and 20 of 20 non-readers; no normal request
  failed meanwhile on any row. Equal.
- **What 5000 slow connections cost**: 41 to 55 MB of RSS on every server. Per connection with
  slow headers: Leyyo 9.4 kB (8.4 to 10.1), the Express adapter 10.5 kB (8.9 to 10.8), the
  Fastify adapter 9.6 kB (9.5 to 9.8). Silent connections: Leyyo 9.8 kB (9.3 to 11.1), the
  Express adapter 10.6 kB (9.4 to 11.2), the Fastify adapter 9.9 kB (9.2 to 10.4). On both rows
  the three ranges overlap: equal. The run before this one (`@leyyo/server` 2.0.82, the same
  day) had Leyyo's silent connection at 7.5 kB (7.1 to 8.3), below both adapters; this run does
  not show that.
- **The whole process, at the start**: Leyyo's is the smallest, 105 to 112 MB against 115 to
  119 MB on the Express adapter and 122 to 126 MB on the Fastify adapter.
- **The whole process, after the catalog was read twice**: Leyyo's is the largest, 284 to 368 MB
  against 214 to 240 MB on the Express adapter and 228 to 255 MB on the Fastify adapter. The two
  reads add 177 to 258 MB to Leyyo's process, 96 to 125 MB to the Express adapter's and 106 to
  129 MB to the Fastify adapter's. With 5000 connections held it stands at 334 to 413 MB against
  284 to 288 MB and 273 to 302 MB. Leyyo's twelve runs fall into two groups before the slow
  clients, six at 283.5 to 293.1 MB and six at 356.8 to 367.5 MB; in the six runs with 5000
  connections the JavaScript heap is 58 to 59 MB in the lower group and 156 to 157 MB in the
  higher one (the result file). In the run on 2.0.82 the twelve lay within 6 MB of each other
  (296.9 to 302.7). Ten runs of the Express adapter are at 231.8 to 240.1 MB and two at 213.5
  and 217.5 MB; eleven of the Fastify adapter at 248.6 to 255.3 MB and one at 227.8 MB.
- **Normal requests meanwhile**: with 5000 slow connections held Leyyo's median is 0.43 ms
  (slow headers) and 0.47 ms (silent) against 0.4 ms and 0.41 ms before them, 0.02 and 0.04 ms
  above the range of the three runs before (0.39 to 0.41, 0.38 to 0.43), while its three runs
  meanwhile spread from 0.32 to 0.49 ms and from 0.23 to 0.51 ms. The Express adapter's median
  with slow headers is 0.29 ms (0.28 to 0.29) against 0.25 ms (0.17 to 0.27) before. On every
  other row of the three servers the median meanwhile is inside or below the range before. On
  every row of every server the two medians are within 0.06 ms of each other. Before the slow
  connections NestJS is ahead on the two rows of 5000 connections, on both adapters: 0.25 and
  0.27 ms on Express and 0.24 and 0.27 ms on Fastify against Leyyo's 0.4 and 0.41 ms, by 0.14 to
  0.16 ms of a request on a new loopback connection; the Fastify adapter also on the row of the
  whole answer (0.2 ms, 0.19 to 0.23, against 0.3 ms, 0.29 to 0.48). The ranges overlap, equal,
  on the row of the stream for both adapters (0.27 and 0.28 ms against 0.37 ms by the medians)
  and on the row of the whole answer for Express (0.32 ms against 0.3 ms). With them held the
  Fastify adapter is ahead on three rows (slow headers, the stream, the whole answer: 0.2, 0.27
  and 0.19 ms against 0.43, 0.37 and 0.28 ms, by 0.09 to 0.23 ms) and overlaps Leyyo on the
  silent row (0.25 ms, 0.22 to 0.31, against 0.47 ms, 0.23 to 0.51); the Express adapter is
  ahead on two (slow headers and the stream: 0.29 and 0.24 ms against 0.43 and 0.37 ms, by 0.13
  to 0.14 ms), overlaps on the silent row (0.21 ms, 0.2 to 0.24; one of Leyyo's three runs at
  0.23 ms) and is equal on the row of the whole answer (0.28 ms on both).
- **The slowest of the 100 requests meanwhile** is one request of a run and stays below 7 ms
  everywhere. With slow headers Leyyo's 2.18 ms (1.68 to 3.49), the Express adapter's 1.72 ms
  (0.89 to 3.24) and the Fastify adapter's 0.9 ms (0.77 to 3.24) overlap, equal; with silent
  connections too (2.38 ms, 1.21 to 3.11; 1.48 ms, 0.92 to 1.63; 1.52 ms, 0.57 to 2.38). With the
  stream unread Leyyo's 2.27 ms (2.15 to 2.28) is above the Express adapter's 1.02 ms (0.87 to
  1.04) and overlaps the Fastify adapter's 1.18 ms (0.81 to 2.24); with the whole answer unread
  Leyyo's 1.56 ms (1.24 to 1.65) is below the Express adapter's 2.07 ms (1.92 to 6.02) and above
  the Fastify adapter's 0.69 ms (0.58 to 1.21), with 0.03 ms between the ranges.
- **20 clients that read nothing of the stream**, 5 s after they asked (Leyyo stops them after
  60 s, see above): 0.3 MB of RSS each on Leyyo (0.2 to 5.2), 0.3 MB (0.3 to 4) on the Express
  adapter, 4 MB (3.8 to 4) on the Fastify adapter; the process stands at 290 MB, 224 MB and
  329 MB. Leyyo and the Express adapter are equal: each has two runs at 0.2 to 0.3 MB a client
  and one at 5.2 MB and at 4 MB, the run whose JavaScript heap is 239 MB and 127 MB against 49 to
  70 MB and 58 to 59 MB in the two others (the result file). The Fastify adapter is at 3.8 to
  4 MB in all three runs, with a heap of 126 to 131 MB: by the medians 3.7 MB a client above the
  two others, about 74 MB with 20 of them, and the ranges overlap through that one run of each.
  In the run on 2.0.82 the Express adapter stood at 4 MB in all three runs, the Fastify adapter
  in two of three, and Leyyo in none (0.1 to 0.3 MB). In buffers: 14.7 MB on Leyyo and on
  Express, 4 MB on Fastify.
- **20 clients that read nothing of the whole answer**, 5 s after they asked (Leyyo cuts them
  after 60 s, see above): 21.5 MB of RSS each on Leyyo (20.6 to 21.6), 17.5 MB (15.7 to 18.7) on
  the Express adapter, 21.7 MB (21.1 to 24.8) on the Fastify adapter; the process stands at
  774 MB, 583 MB and 688 MB. The Express adapter is ahead: by the medians such a client costs
  Leyyo 4 MB more, 80 MB with 20 of them, and the ranges do not overlap (1.9 MB between them).
  Leyyo and the Fastify adapter are equal, the ranges overlap; in the run on 2.0.82 Leyyo's
  23.7 MB (23.6 to 24.5) was above both adapters. In buffers Leyyo holds 213.5 MB and the
  Express adapter 213.6 MB, the answer once for each client; the Fastify adapter holds 640.2 MB,
  three times that. The JavaScript heap meanwhile is 43 MB on Leyyo in all three runs (116 to
  147 MB on 2.0.82), 42 to 107 MB on Express and 110 to 217 MB on Fastify (the result file).
- **Logged**: none of Leyyo's twelve runs of this table wrote a line at `warn` or above, and no
  NestJS run wrote one. In the run on 2.0.82 each of Leyyo's three runs with 20 clients that ask
  for the whole answer at once had one line of its watch of the event loop,
  `leyyo.http.LoopWatch`, "the event loop was held", with `heldMs` 6367, 1687 and 1968 and the
  route `GET /parts` (finding 12); in this run none has it. The watch logs once a piece takes
  1 s; how long the loop is held below that is not a figure of the command, on any of the three,
  and the machine was less busy in this run (see the method). The 100 normal requests of the row
  are sent 5 s after the clients asked, after the 20 answers were made, so the "meanwhile"
  columns do not show that time on any server.

## Tightening it

Limits of 2 s for the headers, 4 s for the whole request and 1 s for an idle connection.

| Step                                     | Leyyo                                                                                                                                                                                                                                                                                                                                           | NestJS, Express                                                                                                                                                                                                        | NestJS, Fastify                                                                                                   |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| the three limits                         | three options of `.http(...)`: `headersTimeoutMs`, `requestTimeoutMs`, `keepAliveTimeoutMs`                                                                                                                                                                                                                                                     | no option: three assignments by hand on `app.getHttpServer()` (`headersTimeout`, `requestTimeout`, `keepAliveTimeout`)                                                                                                 | two options of `new FastifyAdapter(...)`, `requestTimeout` and `keepAliveTimeout`, and `http: { headersTimeout }` |
| the idle connection                      | closed after its 1 s (nvl-t921)                                                                                                                                                                                                                                                                                                                 | the same (nvl-t926)                                                                                                                                                                                                    | the same (nvl-t931)                                                                                               |
| silent, slow headers, slow body          | **cut after 2 s and 4 s**: Leyyo looks a quarter of the smaller limit apart, every 500 ms here; less than 6 s past the limit in the test (nvl-t921)                                                                                                                                                                                             | **not cut after 2 s or 4 s**: cut at the next check of Node.js, which runs every 30 s; 20 s or more in the test (nvl-t926)                                                                                             | the same as Express (nvl-t931)                                                                                    |
| what the client gets                     | `HTTP/1.1 408 leyyo.http.RequestTooSlowError`, `Connection: close` and Leyyo's error body: `name`, `message`, `params: { limitMs }`, `status`, `time`, `correlation`; for a slow body `correlation` is the `Correlation-Id` the request sent, or a new one of its own; without the headers it is the id of the application's context (nvl-t921) | `HTTP/1.1 408 Request Timeout`, `Connection: close`, no body: Node's own answer (nvl-t926)                                                                                                                             | 408 with `{"error":"Request Timeout","message":"Client Timeout","statusCode":408}` (nvl-t931)                     |
| what is logged for a cut                 | one warning for each, `a request did not arrive within its limit; answered 408 and closed`, with `limitMs` and `part` (`headers` or `body`); a slow body's line is in a context of its request, with the attributes `http.request.method` and `url.path` (`POST`, `/orders`) and the same correlation id as its 408 (nvl-t921)                  | nothing (nvl-t926)                                                                                                                                                                                                     | nothing (nvl-t931)                                                                                                |
| the check every second                   | `timeoutCheckMs: 1_000`, an option of `.http(...)`; the limits act within seconds without it too (nvl-t923)                                                                                                                                                                                                                                     | no option: `connectionsCheckingInterval` by hand on `getHttpServer()`, a property Node.js documents only as an option of `createServer` and its types do not have, since NestJS calls `createServer` itself (nvl-t928) | `http: { connectionsCheckingInterval: 1_000 }`, an option Fastify passes to `createServer` (nvl-t933)             |
| a streamed answer nobody reads           | `streamWriteStallMs: 2_000` in `.http(...)` (or `SERVER_STREAM_WRITE_STALL_MS`): the stream is stopped, the socket destroyed, one warning logged in the context of its call, `a stream was stopped, its client read nothing` (nvl-t922)                                                                                                         | no such limit: still held after 12 s (nvl-t927)                                                                                                                                                                        | no such limit: still held after 12 s (nvl-t932)                                                                   |
| a whole answer of 11 MB nobody reads     | the same `streamWriteStallMs`: the socket is destroyed after 2 s and one warning logged in a context of its request, `an answer was cut, its client read nothing`, with the attributes `http.request.method` and `url.path` (`GET`, `/parts`) and the `Correlation-Id` of the head its client got (nvl-t922)                                    | no limit reaches it: still held after 12 s (nvl-t927)                                                                                                                                                                  | the same as Express (nvl-t932)                                                                                    |
| a socket timeout of 3 s for both readers | not needed for them; still no option: `provider.native.setTimeout(3_000)` by hand is taken, and the stall limit of 2 s cuts before it (nvl-t922)                                                                                                                                                                                                | no option: `server.setTimeout(3_000)` by hand; both readers cut (nvl-t927)                                                                                                                                             | `connectionTimeout: 3_000`, an option of Fastify; both readers cut (nvl-t932)                                     |
| a limit on the number of connections     | `maxConnections: 100`, an option of `.http(...)`: 100 held, every further one closed as it comes, one warning for the first (nvl-t920)                                                                                                                                                                                                          | no option; `getHttpServer().maxConnections` by hand (not run)                                                                                                                                                          | no option of Fastify; the same by hand (not run)                                                                  |

The times of the tightened limits, from the command:

| The client                                                            | Leyyo                                                                 | NestJS, Express                                                            | NestJS, Fastify                                                            |
| --------------------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| connects and sends nothing, the limits alone                          | cut after 2.5 s, 408 leyyo.http.RequestTooSlowError with a JSON body  | cut after 30 s, 408 Request Timeout, no body                               | cut after 29.9 s, 408 Request Timeout with a JSON body                     |
| headers, one line a second, never the end, the limits alone           | cut after 2.5 s, 408 leyyo.http.RequestTooSlowError with a JSON body  | cut after 30 s, 408 Request Timeout, no body                               | cut after 29.9 s, 408 Request Timeout with a JSON body                     |
| a body of 4000 bytes, one byte a second, the limits alone             | cut after 4.5 s, 408 leyyo.http.RequestTooSlowError with a JSON body  | cut after 30 s, 408 Request Timeout, no body                               | cut after 29.9 s, 408 Request Timeout with a JSON body                     |
| one request answered, then idle, the limits alone                     | cut after 2 s, after its 200 OK                                       | cut after 2 s, after its 200 OK                                            | cut after 2 s, after its 200 OK                                            |
| connects and sends nothing, and the check every second                | cut after 3 s, 408 leyyo.http.RequestTooSlowError with a JSON body    | cut after 2.9 s, 408 Request Timeout, no body                              | cut after 3 s, 408 Request Timeout with a JSON body                        |
| headers, one line a second, never the end, and the check every second | cut after 3 s, 408 leyyo.http.RequestTooSlowError with a JSON body    | cut after 2.9 s, 408 Request Timeout, no body                              | cut after 3 s, 408 Request Timeout with a JSON body                        |
| a body of 4000 bytes, one byte a second, and the check every second   | cut after 5 s, 408 leyyo.http.RequestTooSlowError with a JSON body    | cut after 4.9 s, 408 Request Timeout, no body                              | cut after 5 s, 408 Request Timeout with a JSON body                        |
| one request answered, then idle, and the check every second           | cut after 2 s, after its 200 OK                                       | cut after 2 s, after its 200 OK                                            | cut after 2 s, after its 200 OK                                            |
| reads nothing of the streamed catalog, the limits alone               | cut after 2.5 s; 0 of 1 get the whole answer when they read after all | still held after 20.1 s; the whole answer is there when it reads after all | still held after 20.1 s; the whole answer is there when it reads after all |
| reads nothing of the 11 MB answer, the limits alone                   | cut after 2.5 s; 0 of 1 get the whole answer when they read after all | still held after 20.1 s; the whole answer is there when it reads after all | still held after 20.1 s; the whole answer is there when it reads after all |
| reads nothing of the streamed catalog, and a socket timeout of 3 s    | cut after 2.5 s; 0 of 1 get the whole answer when they read after all | cut after 9.1 s; 0 of 1 get the whole answer when they read after all      | cut after 9 s; 0 of 1 get the whole answer when they read after all        |
| reads nothing of the 11 MB answer, and a socket timeout of 3 s        | cut after 2.5 s; 0 of 1 get the whole answer when they read after all | cut after 9 s; 0 of 1 get the whole answer when they read after all        | cut after 9 s; 0 of 1 get the whole answer when they read after all        |

- **The limits alone**: Leyyo cuts the silent connection and the slow headers after 2.5 s and
  the slow body after 4.5 s, with its own 408; both NestJS adapters cut all three after 29.9 to
  30 s, at the check of Node.js, not after 2 s or 4 s. The idle connection is cut after 2 s on
  all three, equal.
- **With the check every second**: 2.9 to 3 s for the silent connection and the slow headers,
  4.9 to 5 s for the slow body, 2 s for the idle connection, on all three. Equal. On Leyyo that
  is 0.5 s later than with its own check of every 500 ms.
- **A streamed answer nobody reads**: Leyyo cuts it after 2.5 s (`streamWriteStallMs: 2_000`),
  and a client that reads after all gets 0.8 MB of the 11.2 MB; both NestJS adapters still hold
  it after 20 s.
- **A whole answer nobody reads**: Leyyo cuts it after 2.5 s by the same limit, and a client that
  reads after all gets 1.8 MB of the 11.2 MB; both NestJS adapters still hold it after 20 s.
- **A socket timeout of 3 s** cuts both non-readers after 9 to 9.1 s on both NestJS adapters,
  three times the value that was set; why is not looked into here. On Leyyo both are cut by its
  own limit first, after 2.5 s, so the socket timeout does not act in this run. A client that
  was cut and reads after all gets 0.8 MB of the stream and 1.8 to 1.9 MB of the whole answer,
  on all three.

Lines without blanks and comments. The three limits: Leyyo 3 lines inside the `.http({ ... })`
call it has anyway (4 with `streamWriteStallMs`); NestJS on Express 4 lines (the server, cast
to `Server`, and three assignments); NestJS on Fastify 3 lines in the options of the adapter.
The check every second: 1 line in the same call on Leyyo (`timeoutCheckMs`,
`leyyo/src/tight/app-setup.service.ts`), 1 line and the cast on Express (`nest/src/tight.main.ts`), 1 line on Fastify
(`nest/src/tight-fastify.main.ts`). The socket timeout: 1 line on each. The whole applications:
Leyyo 266 lines in 15 files (the catalog 63, the orders 37, the shop setup 47, the tightened
setup 30, two entries 14, the probe of the suite 75), NestJS 170 lines in 11 files (the catalog
45, the orders 21, the module 10, four entries 49, the probe 45).

## What is checked, and what breaks silently

| Step                                              | Leyyo                                                                                                                                                                                                                                                                                                                                                                                                          | NestJS, Express                                                               | NestJS, Fastify                                                                      |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| the developer names no limit                      | the three limits are set and looked at every 15 s; a stream nobody reads is stopped after 60 s, a whole answer by the same limit (nvl-t919; run with 2 s in nvl-t922, with the 60 s in the command)                                                                                                                                                                                                            | Node's limits apply; an answer nobody reads has no limit (nvl-t924, nvl-t927) | a slow body has no limit at all, `requestTimeout` is `0`; nothing says so (nvl-t929) |
| a limit below 30 s                                | kept: the check moves with the limit (nvl-t921)                                                                                                                                                                                                                                                                                                                                                                | taken without a word, acts at the next 30 s check (nvl-t926)                  | the same as Express (nvl-t931)                                                       |
| a client that reads nothing of a whole answer     | cut after `streamWriteStallMs` with one warning in a context of its request, with its method and path; the line has the correlation id its client got in the head of the answer, sent by the client or not (nvl-t922, finding 11)                                                                                                                                                                              | nothing stops it and nothing is logged (nvl-t927)                             | the same as Express (nvl-t932)                                                       |
| a slow client is cut                              | one warning for each; a slow body's line and its 408 carry the `Correlation-Id` the request sent, or one new id for both, and its method and path; without the headers there is no request, and line and 408 carry the id of the application's context, the same for every such client (nvl-t921)                                                                                                              | no log line, at any level the application writes by default (nvl-t926)        | none (nvl-t931)                                                                      |
| a streamed answer is written                      | nothing printed (nvl-t922; a `MaxListenersExceededWarning` for every streamed answer until `@leyyo/server` 2.0.79, finding 9)                                                                                                                                                                                                                                                                                  | nothing printed (read by hand, 2026-12-10)                                    | nothing printed (read by hand, 2026-12-10)                                           |
| a connection past `maxConnections`                | closed without a byte, a normal request too; one warning for the first, `connections past maxConnections were closed` with `dropped`, then at most one a minute by its README (nvl-t920; 21 closed, one line)                                                                                                                                                                                                  | not run                                                                       | not run                                                                              |
| the whole catalog is answered, 11 MB in one piece | the event loop is held about 120 ms for each `GET /parts` (read by hand, not by the command, finding 12; about 350 ms on 2.0.82); with 20 of them at once the watch logged nothing in the command (1.7 to 6.4 s on 2.0.82); a watch warns, `the event loop was held` with `heldMs` and the routes, once a piece takes 1 s (`SERVER_LOOP_HOLD_WARN_MS`), which a busy machine reaches (nvl-t919 reads the line) | held 14 ms (by hand); no watch, nothing is logged however long                | held 19 ms (by hand); no watch                                                       |
| a socket timeout set by hand                      | it also cuts a request whose handler writes nothing for that long: a slow report, a long poll (Node.js documentation, not run)                                                                                                                                                                                                                                                                                 | the same                                                                      | the same                                                                             |

## Where NestJS is ahead or equal

- **Equal, the limits of slow headers, a silent connection and, on Express, a slow body**: 60 s
  and 300 s on both (nvl-t919, nvl-t924, nvl-t929); Leyyo sets the same numbers Node.js has, and
  looks every 15 s where NestJS looks every 30 s.
- **Ahead on Express, the idle connection**: 5 s against Leyyo's 72 s, so an idle client holds
  its connection a fourteenth of the time (nvl-t924, nvl-t919). Leyyo's 72 s are meant for a load
  balancer in front (its README); that side is not measured here.
- **Equal, how many are held by default**: no limit on any of the three, 300 held at once and
  normal requests answered (nvl-t920, nvl-t925, nvl-t930).
- **Equal on Fastify, the check interval is an option**: `http: { connectionsCheckingInterval }`
  (nvl-t933) and `timeoutCheckMs` (nvl-t923); on Express it is a property set by hand
  (nvl-t928).
- **Ahead on Fastify, the socket timeout is an option**: `connectionTimeout` (nvl-t932), where
  Leyyo and the Express adapter take it by hand on the server (nvl-t922, nvl-t927). Leyyo no
  longer needs it for a client that does not read.
- **Equal on Fastify, the 408 has a JSON body** (nvl-t931, nvl-t921); Express sends Node's bare
  408 (nvl-t926).
- **Equal, nothing is printed for a streamed answer**: no warning of Node.js on Leyyo either
  since `@leyyo/server` 2.0.80 (nvl-t922, finding 9); both NestJS adapters print nothing (read
  by hand).
- **Ahead, how long the whole catalog holds the event loop** (read by hand, not by the command,
  finding 12): one `GET /parts` holds it 14 ms on Express (13 to 17) and 19 ms on Fastify (12 to
  22), against 120 ms on Leyyo (108 to 141), six to nine times as long; six of them at once are
  all answered after 134 ms on both adapters against 1.1 s on Leyyo (0.74 to 1.9). On
  `@leyyo/server` 2.0.82 Leyyo's hold was about 350 ms. Leyyo's watch, which logs at 1 s, wrote
  nothing in the run of the command.
- **Equal, the measured times with the check every second**: 2.9 to 3 s for slow headers and a
  silent connection, 4.9 to 5 s for a slow body, 2 s for the idle connection, on all three. With
  the defaults and with the tightened limits alone Leyyo cuts sooner (below).
- **Equal, 5000 slow connections**: all held on all three, no normal request failed, and on
  every server the median of a normal request with them is within 0.06 ms of the one before
  them (on Leyyo 0.03 and 0.06 ms higher, on Express 0.04 ms higher with slow headers and
  0.06 ms lower with silent connections, on Fastify 0.02 and 0.04 ms lower).
- **Equal, what a slow connection costs**: with slow headers 10.5 kB of RSS (8.9 to 10.8) on
  Express and 9.6 kB (9.5 to 9.8) on Fastify against Leyyo's 9.4 kB (8.4 to 10.1); silent,
  10.6 kB (9.4 to 11.2) and 9.9 kB (9.2 to 10.4) against 9.8 kB (9.3 to 11.1). The ranges
  overlap on both rows.
- **Ahead, a normal request, on most rows**: before the slow connections a median of 0.25 and
  0.27 ms on Express and 0.24 and 0.27 ms on Fastify against Leyyo's 0.4 and 0.41 ms on the two
  rows of 5000 connections; with the connections or clients held, 0.29 and 0.24 ms on Express on
  two rows and 0.19 to 0.27 ms on Fastify on three against Leyyo's 0.28 to 0.43 ms. 0.09 to
  0.23 ms of a request where the ranges do not overlap. Equal where they overlap: before, the
  row of the stream on both adapters and the row of the whole answer on Express; meanwhile, the
  silent row on both and the row of the whole answer on Express (0.28 ms on both).
- **Ahead, the size of the process once the catalog was answered**: 214 to 240 MB on Express and
  228 to 255 MB on Fastify after one whole answer and one stream of the catalog, against Leyyo's
  284 to 368 MB. At the start Leyyo's is the smaller one, 105 to 112 MB against 115 to 126 MB.
- **Ahead on Express, a client that reads nothing of the whole answer, while it is held**:
  17.5 MB of RSS each (15.7 to 18.7) against Leyyo's 21.5 MB (20.6 to 21.6); with 20 of them
  583 MB against 774 MB. Leyyo cuts such a client after 60 s; the adapters hold it.
- **Equal on Fastify, the same client**: 21.7 MB of RSS each (21.1 to 24.8) against Leyyo's
  21.5 MB (20.6 to 21.6); the ranges overlap.
- **Equal on Express, a client that reads nothing of the stream, while it is held**: 0.3 MB of
  RSS each (0.3 to 4) against Leyyo's 0.3 MB (0.2 to 5.2).
- **Equal on Express, the buffers of a whole answer nobody reads**: 213.6 MB for 20 clients
  against Leyyo's 213.5 MB, the answer once for each.

Where Leyyo is ahead: the three limits are named options with documented defaults, where NestJS
has none and its documentation no page for them; with the defaults slow headers and a silent
connection are cut after 74.9 s and a slow body after 315 s, where the adapters cut after 89.9
to 90 s and 329.9 s, the same limits looked at every 15 s instead of every 30 s; a limit below
30 s is kept, cut after 2.5 s and 4.5 s in the run of the command and less than 6 s past 2 s and
4 s in the test, where both adapters cut at Node's 30 s check (nvl-t921, nvl-t926, nvl-t931);
the 408 is Leyyo's error shape and each cut is logged once, where Express sends Node's bare 408
and neither adapter logs (nvl-t921, nvl-t926, nvl-t931); the cut of a slow body is found by the
`Correlation-Id` its request sent, in the 408 and in the log, with its method and path
(nvl-t921); a whole answer nobody reads is cut after `streamWriteStallMs`, after 60.5 s with the
defaults and 2.5 s with 2 s in the run, where both adapters still hold it after 150 s and until
a socket timeout is set, and the line of the cut has the `Correlation-Id` its client got
(nvl-t922, nvl-t927, nvl-t932); the number of connections has an option, `maxConnections`,
where NestJS has a property set by hand, and the first connection it closes is logged
(nvl-t920); a held event loop is reported with its routes, where NestJS has no watch (finding
12); a streamed answer nobody reads is stopped by default, with a warning, after 60.4 s in the
run, where both adapters still hold it after 150 s (nvl-t922, nvl-t927, nvl-t932); while such a
stream is held it costs 0.3 MB of RSS a client against 4 MB on the Fastify adapter by the
medians (equal with Express; one of Leyyo's three runs at 5.2 MB, so the ranges overlap);
against the Fastify adapter, a slow body has a limit by default, 315 s in the run against still
open after 400 s (nvl-t919, nvl-t929); and the process at its start is 105 to 112 MB against
115 to 126 MB.

## Findings against Leyyo

1. **Fixed in `@leyyo/server` 2.0.79: a limit below 30 s is kept** (nvl-t921). The server looks
   a quarter of the smaller limit apart (500 ms for 2 s and 4 s, 15 s with the defaults), and
   `timeoutCheckMs` of `.http(...)` names another interval (nvl-t923). In the run of the
   command limits of 2 s and 4 s cut after 2.5 s and 4.5 s, and the defaults of 60 s and 300 s
   after 74.9 s and 315 s. Was, on 2.0.78: 30 s for both tightened limits, 90 s and 330 s with the
   defaults, the check Node.js runs every 30 s; the interval had no option, only
   `connectionsCheckingInterval` by hand on `native`.
2. **Fixed in `@leyyo/server` 2.0.79: a client that reads nothing of a whole answer is cut**
   (nvl-t922): after `streamWriteStallMs` the socket is destroyed and one warning is logged
   ("an answer was cut, its client read nothing", with `status` and `bufferedBytes`). In the
   run of the command: cut after 60.5 s with the defaults and after 2.5 s with a limit of 2 s. Was, on 2.0.78: still held after 150 s and after 20 s; the 11 MB of `GET /parts` stayed
   in the process for as long as the client kept its connection, as on both NestJS adapters,
   until a socket timeout was set by hand.
3. **Fixed in `@leyyo/server` 2.0.79: the 408 is Leyyo's** (nvl-t921): the status line names
   `leyyo.http.RequestTooSlowError`, the body is the `ErrorResponse` with `params: { limitMs }`,
   and each cut is logged once as a warning with `limitMs` and `part`; the same in every row of
   the command, nine cuts and nine warnings with the defaults. Was, on 2.0.78: Node's bare
   `408 Request Timeout` without a body, and nothing logged. What was left of it is finding 10.
4. **Fixed in `@leyyo/server` 2.0.79 and 2.0.80: a limit on the number of connections**
   (nvl-t920): `maxConnections` of `.http(...)`, no limit by default (2.0.79), and a warning for
   the first connection it closes, "connections past maxConnections were closed" with
   `provider`, `maxConnections` and `dropped`, then at most one a minute (2.0.80; the test closes
   21 and reads one line). Was: no option, by hand on `native`; then, on 2.0.79, a connection
   past the limit was closed without a log line.
5. **A client that reads nothing of a whole answer costs more memory than on the Express
   adapter, and as much as on the Fastify adapter** (the command): 21.5 MB of RSS for each such
   client (20.6 to 21.6) against 17.5 MB (15.7 to 18.7) on the Express adapter and 21.7 MB (21.1
   to 24.8) on the Fastify adapter, 774 MB with 20 of them against 583 MB and 688 MB. Leyyo
   holds the answer once in buffers for each client (213.5 MB for 20), as the Express adapter
   does, where the Fastify adapter holds it three times, and its JavaScript heap is 43 MB
   against 42 to 107 MB and 110 to 217 MB. Was, on 2.0.82: 23.7 MB a client (23.6 to 24.5), above
   both adapters, and a heap of 116 to 147 MB. Was, on 2.0.78: 36.2 MB a client, 640.1 MB in
   buffers and a heap of 396 to 445 MB. Such a client is also cut after `streamWriteStallMs`
   (finding 2), so the memory is held for 60 s by default.
6. **Once the catalog was answered the process is larger, and a normal request is slower than
   on NestJS on most rows** (the command): 284 to 368 MB of RSS after one whole answer and one
   stream of the catalog against 214 to 255 MB, and a median of 0.28 to 0.47 ms for
   `GET /parts/top` on a new connection against 0.19 to 0.32 ms; the ranges of the runs overlap
   on six of the sixteen comparisons, equal there (see the reading of the table).
   With 5000 slow connections held Leyyo's median is 0.03 and 0.06 ms higher than before them.
   At its start Leyyo's process is the smaller one, 105 to 112 MB against 115 to 126 MB; the two
   reads of the catalog add 177 to 258 MB to it and 96 to 129 MB to NestJS's. Its runs fall into
   two groups, 284 to 293 MB and 357 to 368 MB, as they did on 2.0.78 (318 to 363 MB); on 2.0.82
   all twelve were at 297 to 303 MB.
7. **No longer seen in the command: a socket timeout set by hand acts late.** With 3 s set on
   `native` and `streamWriteStallMs` of 2 s, the whole answer is cut by the stall limit after
   2.5 s, before the socket timeout. Was, on 2.0.78, where no limit reached the whole answer:
   cut after 9.6 s. Both NestJS adapters cut after 9 to 9.1 s. Whether a socket timeout alone
   still acts after three times its value on Leyyo is not run.
8. **Fixed in `@leyyo/server` 2.0.79: a stream read to its end logs no warning** (read by hand,
   2026-12-10: three whole reads of `GET /parts/feed`, no line at `warn`; and in the command
   none of the twelve count runs has the line). Was: every count run
   of the command had one line of `leyyo.http.ReplyStream`, "a stream was not written to its
   end", for the warm-up read of the feed, although the client got all of it.
9. **Fixed in `@leyyo/server` 2.0.80: no `MaxListenersExceededWarning` for a streamed answer**
   (nvl-t922: a stream and a whole answer, nothing of Node.js in the output of the process;
   nvl-t921 the same for the slow senders). Was, on 2.0.79: one `GET /parts/feed`, read to its
   end or not at all, and the process wrote to stderr "MaxListenersExceededWarning: Possible
   EventEmitter memory leak detected. 11 close listeners added to [ServerResponse]", once for
   each streamed answer.
10. **Fixed in `@leyyo/server` 2.0.80 and 2.0.81, as far as a request exists: the cut of a slow
    body and of a whole answer is logged in a context of its request** (nvl-t921, nvl-t922). A
    slow body's 408 and its warning carry the `Correlation-Id` the request sent, or one new id
    for both; the warning for a whole answer that was cut has kind `http`. Since 2.0.81 both
    lines name their request by the call attributes `http.request.method` and `url.path`
    (`POST`, `/orders`; `GET`, `/parts`; the path without the query, read in the code), the
    names the line of a stopped stream has too; they have no `http.route`, the route template is
    known only inside the call, and no `route` field (the tests take exactly these two
    attributes and no `fields.route`). Was, on 2.0.80: the request as a field of its own,
    `fields.route` (`POST /orders`, `GET /parts`), where the stopped stream had
    `attributes['http.route']`. Was, before 2.0.80: all of them in the application's context,
    one id for every client. Unchanged, and so by the Leyyo side: slow or missing headers are no
    request yet, so their 408 and their line carry the id of the application's context, the same
    for every such client, and no attributes (nvl-t921), also when the header lines that did
    arrive had a `Correlation-Id` (read by hand).
11. **Fixed in `@leyyo/server` 2.0.81: the warning for a whole answer that was cut has the id
    its client got, sent by the client or not** (nvl-t922). `GET /parts` without a
    `Correlation-Id`, nothing read for `streamWriteStallMs`: the head of the answer has
    `Correlation-Id: A` and the line "an answer was cut, its client read nothing" has
    `correlationId: A`; with `Correlation-Id: C` in the request, both have C. The context of the
    line takes the id of the head already written, also one written with
    `writeHead(status, headers)` (`_sentCorrelationOf` of `dist/server/node-provider.js`), then
    the id the request sent, and only then a new one. Was, on 2.0.80 with `@leyyo/server-node`
    2.0.25: without a `Correlation-Id` in the request the line had an id made for the line,
    which the client never got, because `response.getHeader(...)` does not see a head written
    with `writeHead`.
12. **The whole catalog holds the event loop about 120 ms on Leyyo, 14 and 19 ms on NestJS**
    (read by hand, not by the command: 2026-12-10, `@leyyo/core` 2.0.175 and `@leyyo/server`
    2.0.86, a client on Node's `http` that is not in the repository, one server at a time, a
    load average of about 10 on 16 cores). How long one `GET /parts` holds the loop, taken as
    the wait of a small request sent beside it, 10 times: 120 ms on Leyyo (108 to 141), 14 ms on
    the Express adapter (13 to 17), 19 ms on the Fastify adapter (12 to 22); Leyyo's is six to
    nine times the adapters'. The whole `GET /parts`: 129 ms (118 to 151), 23 ms (22 to 26) and
    28 ms (21 to 33). Six `GET /parts` at once, until all are answered, 5 times: 1.1 s on Leyyo
    (0.74 to 1.9), 134 ms on Express (131 to 145), 134 ms on Fastify (128 to 139). A small
    request on a kept-alive connection, 300 times, the median: 0.19 ms on Leyyo, 0.12 ms on both
    adapters. Was, on 2.0.82 (read with `monitorEventLoopDelay` of `node:perf_hooks`, a load
    average of 28 to 47): 346 to 397 ms in one piece on Leyyo against 20 to 27 ms and at most
    25 ms; a CPU profile then put most of the piece in the output check and the copy of the
    100 000 parts (`@Output`) and about 13 ms of it in writing the JSON, where NestJS only calls
    `JSON.stringify`. Leyyo watches its loop and NestJS does not: at 1 s in one piece
    (`SERVER_LOOP_HOLD_WARN_MS`) it logs `leyyo.http.LoopWatch`, "the event loop was held", with
    `heldMs` and the routes. On 2.0.82 a run of the whole repository logged it once in nvl-t919
    (`heldMs` 2201, routes `GET /parts/top` and `GET /parts`), so nvl-t919 and nvl-t922 allow
    that one line when it names `GET /parts` and no other line at `warn`; a hold that does not
    name it fails them. In the command on 2.0.86 none of the three runs with 20 `GET /parts` at
    once logged the line (a load average of about 3.5 to 6); on 2.0.82 each had logged it once,
    `heldMs` 6367, 1687 and 1968 (a load average of about 7 to 12.5). The command itself has no
    figure for the loop, on any of the three.

## The same catalog with a changed field

Both applications answer the catalog a second time, `GET /parts/labeled`: the same 100 000 parts
with every `sku` in lower case (`VELO-000000` is sent as `velo-000000`), changed on the way out
and not in what the shelf keeps, so the plain answer and the one with a changed field can be
measured side by side. It is not measured yet; the suite has the facts.

|                           | Leyyo (nvl-t987)                                                                                                                                                                                 | NestJS, Express and Fastify (nvl-t988)                                                                                               |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| How it is written         | a second DTO, `velo.shop.LabeledPart`, with a pipe in `response` mode on `sku`; the pipe is the sample's own, three lines of `definePipe` of `@leyyo/core`; `@Output('velo.shop.LabeledPart[]')` | a class `LabeledPart` with class-transformer's `@Transform` on `sku`; the route under `@UseInterceptors(ClassSerializerInterceptor)` |
| What the handler returns  | the plain objects of the shelf, as `GET /parts` does                                                                                                                                             | instances of the class, made once at the first read and kept by the shelf; a plain object would be sent unchanged                    |
| The answer                | 200, 100 000 parts, the first `velo-000000`; `GET /parts` still answers `VELO-000000`                                                                                                            | the same on both adapters                                                                                                            |
| Which path wrote the body | the compiled plan of the DTO, for `GET /parts` and for `GET /parts/labeled`: with `LOG_LEVEL=debug` neither handler logs `leyyo.core.handler.output-pipeline` (`@leyyo/core` 2.0.180)            | not told by the framework                                                                                                            |

`@leyyo/rule-pipe` has `Lowercase`, but a pipe runs in the mode of its definition and that one is
an input pipe (`beforeValidate`); its only pipe in `response` mode is `ToJsonString`. So the
sample defines the pipe itself, as the NestJS side writes its function into `@Transform`.

## What the numbers do not say

- One machine, loopback, one process per server; a real slow client is far away and behind a
  proxy or a load balancer that has limits of its own, which usually act first.
- The limits are those of `node:http`; HTTP/2, TLS handshakes and WebSocket connections are not
  covered.
- The catalog answer goes through Leyyo's output check (every one of the 100 000 parts against
  its `@Output` type) and through NestJS's plain serialization; what that costs while non-readers
  are served shows in the "meanwhile" columns and is not a row of its own.
- RSS is read with `ps` and includes what the collector has not given back; the per-connection
  figure is the difference of two readings divided by the connections.
- The times of the sending clients come from three connections opened together on one process,
  so the three agree by construction; a connection opened at another moment meets the check
  (every 30 s, every 15 s on Leyyo with its defaults) earlier or later.
- The slowest request of a run is a single request, and other programs ran on the machine (see
  the method); the medians are the steadier figure.
- The memory of the clients that do not read is taken 5 s after they asked, and the normal
  requests of those rows are sent after that; what a normal request waits while 20 answers of
  11 MB are made is not a column (the "Logged" reading has what Leyyo's watch said of it).

## Method of the command

`commands/measure.cjs` builds the shared workspace and both applications, then takes the three
servers one after another, never two at once, each started from `dist/` with
`NODE_ENV=production` and the logging each framework has by default. For each: (1) the limits
read from the server; three connections of each of the four sending kinds at once, watched for
400 s, and meanwhile three stream non-readers and then three buffered non-readers for 150 s
each; (2) the tightened entry, one connection of each kind, with the limits alone (45 s), with
the check every second (20 s), and the two non-readers without and with the socket timeout; (3)
the count rows, each run on a fresh process: RSS at the start, right after the process listens;
then `GET /parts` and `GET /parts/feed` are read once each, so the catalog exists, and "RSS
before" is taken after them, so it holds what one whole answer and one stream of 11 MB left
behind; then 5000 slow-header or silent connections (20 non-readers), RSS with them, and 100 normal
requests one after another before and meanwhile, three runs per row, the median and the lowest
and highest. The connections of a row are opened in waves of 50, each wave after the server
counts the ones before it, so the listen queue of the kernel (128 on macOS) never resets one
before the application accepted it. It writes `results/slow-client-<date>.json` (Node.js,
platform, CPU, package versions, parameters, every run; no host or user name) and prints the
tables above.

The real run holds up to 5000 sockets on each side and, in the non-reader rows, up to 0.8 GB in
the application. It needs a file descriptor limit above the number of connections
(`ulimit -n`); when the server or the command can open no more, the "held at once" column shows
fewer than asked. Nothing else should load the machine meanwhile.

The run of 2026-12-10 took 1545 s (26 minutes) on an Apple M3 Max (16 cores, 64 GB, macOS,
`darwin 24.2.0 arm64`), with the file descriptor limit of the shell raised to 65536
(`ulimit -n 65536`). The machine was not idle: other programs ran throughout, with a load
average of about 3.5 at the start, falling from about 7 in the quarter of an hour before, and
about 6 at the end, on 16 cores.

## Not measured

- More than 5000 connections and the point where a process runs out of file descriptors or
  memory; `maxConnections` under load (the suite runs it with 100, nvl-t920) and on NestJS.
- A proxy or load balancer in front, HTTP/2, TLS.
- Leyyo on its Express and Fastify providers (`@leyyo/server-express`, `@leyyo/server-fastify`):
  their README gives them the same three limits; not run.
- The documented way to give the Express adapter a server of one's own (`http.createServer`
  with options around `app.init()`, the "HTTPS and multiple servers" page of the NestJS FAQ),
  which would take `connectionsCheckingInterval` as an option; not run.
- `headersTimeoutMs` above `requestTimeoutMs`, which Leyyo refuses at start by its types
  (`leyyo.http.headers-timeout`); not run.
- How long the connection of `workspaces/upload` nvl-t805 is kept; by the limits above it would
  be Leyyo's `requestTimeoutMs`, not run.
- What a socket timeout does to a slow handler (read in the Node.js documentation).
