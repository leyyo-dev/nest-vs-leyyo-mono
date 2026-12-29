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
npm test -w @leyyo/vs-nest-slow-client                 # the facts, about 35 s
node workspaces/slow-client/commands/measure.cjs             # the times and the memory, about 27 minutes
node workspaces/slow-client/commands/measure.cjs --quick     # the same steps in about 4 minutes, to see it work
```

It needs no container and writes no file but its result. Three servers are compared: Leyyo on
`@leyyo/server-node`, NestJS on the Express adapter (its default), and NestJS on the Fastify
adapter as the community row.

Tested (2026-12-29, the command): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/core`,
`@nestjs/common`, `@nestjs/platform-express` (Express 5.3.0) and `@nestjs/platform-fastify`
(Fastify 5.12.10) 12.7.6; `@leyyo/core` 2.0.323, `@leyyo/server` 2.0.172 on `@leyyo/server-node`
2.0.49, `@leyyo/common-http` 2.0.103, `@leyyo/security` 2.0.64. The suite is recorded on 2026-12-12
with `@leyyo/core` 2.0.216, `@leyyo/server` 2.0.105, NestJS 12.6.3, class-validator 0.15.1 and
class-transformer 0.5.1. The route `GET /parts/labeled` (nvl-t987, nvl-t988) is not a row of the
command; its times, and the other figures marked "read by hand", were not read again on 2026-12-29:
they are of 2026-12-10 with `@leyyo/core` 2.0.180 and `@leyyo/server` 2.0.87 unless a later day is
named (see "The same catalog with a changed field").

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
| a whole answer nobody reads                   | the same 60 s (run with 2 s, nvl-t922; 60.1 s in the command) | no limit                   | no limit                   |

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
| connects and sends nothing                | cut after 74.9 s, 408 leyyo.http.RequestTooSlowError with a JSON body  | cut after 89.9 s, 408 Request Timeout, no body                              | cut after 89.9 s, 408 Request Timeout with a JSON body                      |
| headers, one line a second, never the end | cut after 74.9 s, 408 leyyo.http.RequestTooSlowError with a JSON body  | cut after 89.9 s, 408 Request Timeout, no body                              | cut after 89.9 s, 408 Request Timeout with a JSON body                      |
| a body of 4000 bytes, one byte a second   | cut after 315 s, 408 leyyo.http.RequestTooSlowError with a JSON body   | cut after 330 s, 408 Request Timeout, no body                               | still open after 400.1 s                                                    |
| one request answered, then idle           | cut after 73 s, after its 200 OK                                       | cut after 6 s, after its 200 OK                                             | cut after 73 s, after its 200 OK                                            |
| reads nothing of the streamed catalog     | cut after 60.3 s; 0 of 3 get the whole answer when they read after all | still held after 150.2 s; the whole answer is there when it reads after all | still held after 150.3 s; the whole answer is there when it reads after all |
| reads nothing of the 11 MB answer         | cut after 60.1 s; 0 of 3 get the whole answer when they read after all | still held after 150.4 s; the whole answer is there when it reads after all | still held after 150.4 s; the whole answer is there when it reads after all |

3 connection(s) of each kind at once on one process; watched for 400 s, the clients that do not read for 150 s each.

The senders are timed by the client, the two clients that do not read by asking the server
twice a second, so their times are good to about a second. The three connections of a kind were
opened together and were cut together.

- **Silent and slow headers**: cut after 74.9 s on Leyyo and after 89.9 s on both NestJS adapters,
  not after the 60 s of `headersTimeout`: the limit, then the next check, which Leyyo runs every 15 s
  and Node.js every 30 s. The limit is the same; Leyyo cuts 15 s sooner.
- **A slow body**: cut after 315 s on Leyyo and after 330 s on the Express adapter, the 300 s and
  the next check; again 15 s apart. On the Fastify adapter all three were still open when the watch
  ended after 400.1 s.
- **An idle connection**: cut after 6 s on the Express adapter, after 73 s on Leyyo and on the
  Fastify adapter.
- **What the client gets**: Leyyo's `408 leyyo.http.RequestTooSlowError` with a JSON body, Node's
  bare `408 Request Timeout` on the Express adapter, a 408 with a JSON body on the Fastify
  adapter. Leyyo logged one warning for each of its nine cuts, the NestJS adapters nothing.
- **A streamed answer nobody reads**: Leyyo cut all three after 60.3 s and logged one warning for
  each; a client that reads after all then gets 0.8 MB of the 11.2 MB. Both NestJS adapters still
  held all three after 150.2 s and 150.3 s, and the whole answer was there for a client that read
  after all.
- **A whole answer nobody reads**: Leyyo cut all three after 60.1 s, by the same limit, and logged
  one warning for each; a client that reads after all then gets 2.7 to 5.6 MB of the 11.2 MB. Both
  NestJS adapters still held all three after 150.4 s, and the whole answer was there for a client
  that read after all.
- These times are those of every earlier run, to 0.2 s (see "Across the runs").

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
| headers, one line a second, never the end | Leyyo           | 5000 of 5000 | 113.7 MB (113.4 to 114.2) | 221.1 MB (221 to 266.5)   | 285.5 MB (281.8 to 313.3) | 12.5 kB (9.6 to 13.2)  | 0.2 MB                      | 0.47 ms (0.36 to 0.5)           | 0.32 ms (0.24 to 0.35) | 1.45 ms (0.89 to 2.65) | 0      |
| headers, one line a second, never the end | NestJS, Express | 5000 of 5000 | 117 MB (116.6 to 117.3)   | 232.1 MB (231.9 to 236.9) | 285.3 MB (284.6 to 288.9) | 10.8 kB (10.6 to 10.9) | 0.3 MB                      | 0.42 ms (0.32 to 0.44)          | 0.32 ms (0.25 to 0.35) | 2.15 ms (0.85 to 2.7)  | 0      |
| headers, one line a second, never the end | NestJS, Fastify | 5000 of 5000 | 124.1 MB (123.7 to 124.5) | 228.7 MB (228.1 to 246.8) | 291.9 MB (290.6 to 300.8) | 12.8 kB (11.1 to 12.9) | 0.3 MB                      | 0.32 ms (0.28 to 0.33)          | 0.34 ms (0.26 to 0.34) | 2.5 ms (0.91 to 2.6)   | 0      |
| connects and sends nothing                | Leyyo           | 5000 of 5000 | 110.9 MB (110.1 to 113.2) | 255.5 MB (217.4 to 275.6) | 302.8 MB (276.7 to 336.2) | 12.1 kB (9.7 to 12.4)  | 0.2 MB                      | 0.44 ms (0.33 to 0.47)          | 0.36 ms (0.31 to 0.39) | 2.7 ms (2.37 to 2.79)  | 0      |
| connects and sends nothing                | NestJS, Express | 5000 of 5000 | 116.5 MB (116.4 to 121.3) | 231.8 MB (215.5 to 236.9) | 286 MB (278.7 to 289.2)   | 11.1 kB (10.7 to 12.9) | 0.3 MB                      | 0.33 ms (0.31 to 0.48)          | 0.22 ms (0.21 to 0.23) | 1.64 ms (1.42 to 2.49) | 0      |
| connects and sends nothing                | NestJS, Fastify | 5000 of 5000 | 124.5 MB (123.6 to 125.4) | 247.4 MB (230.7 to 252.4) | 299.1 MB (298 to 301.8)   | 10.4 kB (10.1 to 14)   | 0.3 MB                      | 0.46 ms (0.34 to 0.47)          | 0.37 ms (0.3 to 0.38)  | 2.31 ms (1.9 to 2.48)  | 0      |
| reads nothing of the streamed catalog     | Leyyo           | 20 of 20     | 112 MB (111.1 to 114.1)   | 219.6 MB (218.3 to 220.8) | 222.8 MB (221.6 to 233.3) | 0.2 MB (0.2 to 0.6)    | 4 MB                        | 0.48 ms (0.42 to 0.49)          | 0.42 ms (0.28 to 0.42) | 0.95 ms (0.8 to 1.34)  | 0      |
| reads nothing of the streamed catalog     | NestJS, Express | 20 of 20     | 116.8 MB (116.5 to 119.8) | 233 MB (232.9 to 233.5)   | 285 MB (283.7 to 294.9)   | 2.6 MB (2.5 to 3.1)    | 4 MB                        | 0.42 ms (0.29 to 0.45)          | 0.39 ms (0.3 to 0.39)  | 0.92 ms (0.85 to 1.76) | 0      |
| reads nothing of the streamed catalog     | NestJS, Fastify | 20 of 20     | 124.6 MB (123.9 to 125)   | 248.5 MB (246.7 to 248.8) | 296.4 MB (291.9 to 298.5) | 2.5 MB (2.2 to 2.5)    | 4 MB                        | 0.39 ms (0.36 to 0.42)          | 0.26 ms (0.22 to 0.32) | 0.7 ms (0.6 to 0.88)   | 0      |
| reads nothing of the 11 MB answer         | Leyyo           | 20 of 20     | 113.3 MB (111.5 to 114.3) | 219.5 MB (217.5 to 258.3) | 501.6 MB (493.3 to 538.8) | 14 MB (13.8 to 14.1)   | 213.5 MB                    | 0.44 ms (0.37 to 0.45)          | 0.24 ms (0.21 to 0.43) | 0.79 ms (0.75 to 0.87) | 0      |
| reads nothing of the 11 MB answer         | NestJS, Express | 20 of 20     | 115.7 MB (115.7 to 119.6) | 229.5 MB (214.6 to 229.8) | 484.8 MB (483.3 to 501.4) | 13.5 MB (12.7 to 13.6) | 213.6 MB                    | 0.46 ms (0.45 to 0.48)          | 0.36 ms (0.24 to 0.41) | 0.89 ms (0.8 to 1.11)  | 0      |
| reads nothing of the 11 MB answer         | NestJS, Fastify | 20 of 20     | 123.1 MB (123.1 to 125.2) | 233.3 MB (224.7 to 247.1) | 477.1 MB (468.6 to 541.2) | 12.2 MB (12.2 to 14.7) | 640.2 MB                    | 0.38 ms (0.27 to 0.38)          | 0.31 ms (0.27 to 0.33) | 0.79 ms (0.72 to 0.84) | 0      |

Median of 3 run(s), lowest to highest in brackets; each run a fresh process; 100 normal requests one after another, each on a new connection; RSS read with `ps`, the buffers from `process.memoryUsage()` of the application.

Each column is the median of its own three values, so "RSS with them" less "RSS before" is not
exactly the per-connection column times the connections. "RSS at the start" is read right after
the process listens; "RSS before" after the catalog was read once as a whole answer and once as
a stream (see the method).

- **Held**: 5000 of 5000 on all three, in every run, and 20 of 20 non-readers; no normal request
  failed meanwhile on any row. Equal.
- **What 5000 slow connections cost**: 47 to 64 MB of RSS by the medians on every server. Per
  connection with slow headers: Leyyo 12.5 kB (9.6 to 13.2), the Express adapter 10.8 kB (10.6 to
  10.9), the Fastify adapter 12.8 kB (11.1 to 12.9). Silent connections: Leyyo 12.1 kB (9.7 to 12.4),
  the Express adapter 11.1 kB (10.7 to 12.9), the Fastify adapter 10.4 kB (10.1 to 14). All ranges
  overlap: equal. On 2026-12-12 Leyyo's range was below both adapters' on both kinds (10.1 and 9.4
  kB); that lead is not in this run.
- **The whole process, at the start**: Leyyo's is the smallest, 110.1 to 114.3 MB against 115.7
  to 121.3 MB on the Express adapter and 123.1 to 125.4 MB on the Fastify adapter; the ranges do not
  overlap, as in every earlier run, but against Express they are only 1.4 MB apart.
- **The whole process, after the catalog was read twice**, the sample 1 s after it: eight of
  Leyyo's twelve runs stand at 217.4 to 221.1 MB and four at 255.5 to 275.6 MB, the Express
  adapter's twelve at 214.6 to 236.9 MB, the Fastify adapter's at 224.7 to 252.4 MB. With 5000
  connections held Leyyo stands at 276.7 to 336.2 MB against 278.7 to 289.2 MB and 290.6 to 301.8
  MB. This is not a verdict: which value a run lands in follows when V8 grew its heap, and since RSS
  hardly drops after a collection, the RSS read after the two forced collections (next section) still
  follows it. The earlier runs show the same: 228.8 to 236.6 MB in all twelve on 2026-12-12 at
  17:58, 305.6 to 317.7 MB in eight of twelve at 12:15 with the same packages. The wide ranges of
  the per-connection figures on Leyyo come from the runs that started high. The figure that does not
  depend on it is `heapUsed` after the collections (next section).
- **Normal requests meanwhile**: with the slow clients held no median of a normal request is above
  the one before them on Leyyo and on the Express adapter, on any row (Leyyo 0.32 ms against 0.47
  ms with slow headers and 0.36 ms against 0.44 ms with silent connections); on the Fastify adapter
  one is, with slow headers, 0.34 ms against 0.32 ms, the ranges overlapping. Between the servers
  there are sixteen comparisons (four rows, two adapters, before the slow clients and with them).
  NestJS's range is below Leyyo's on two: before the slow headers on Fastify, 0.32 ms (0.28 to 0.33)
  against 0.47 ms (0.36 to 0.5), and with the silent connections held on Express, 0.22 ms (0.21 to
  0.23) against 0.36 ms (0.31 to 0.39). The other fourteen overlap; Leyyo's range is below on none.
  Leyyo's medians are 0.24 to 0.48 ms, the Express adapter's 0.22 to 0.46 ms, the Fastify adapter's
  0.26 to 0.46 ms. How many comparisons NestJS leads moves from run to run (from none to eleven), so
  it is no verdict (see "Across the runs").
- **The slowest of the 100 requests meanwhile** is one request of a run. It stays below 3 ms
  everywhere, the highest 2.79 ms in one run of Leyyo with silent connections. On all eight
  comparisons the ranges overlap: equal.
- **20 clients that read nothing of the stream**, 5 s after they asked (Leyyo stops them after 60
  s, see above): 0.2 MB of RSS each on Leyyo (0.2 to 0.6), 2.6 MB (2.5 to 3.1) on the Express
  adapter, 2.5 MB (2.2 to 2.5) on the Fastify adapter; the process stands at 223 MB, 285 MB and
  296 MB. The figure is not what the clients cost: it is the move of the process between two
  readings, which follows V8's heap as above (on 2026-12-12 the Fastify adapter had 0.3 MB). What the
  clients hold is in buffers, 4 MB on all three: equal.
- **20 clients that read nothing of the whole answer**, 5 s after they asked (Leyyo cuts them
  after 60 s, see above): 14 MB of RSS each on Leyyo (13.8 to 14.1), 13.5 MB (12.7 to 13.6) on
  the Express adapter, 12.2 MB (12.2 to 14.7) on the Fastify adapter; the process stands at 502
  MB, 485 MB and 477 MB. The Express adapter is ahead of Leyyo, by 0.5 MB a client by the medians
  (1.04 times as much on Leyyo), the ranges 0.2 MB apart; against the Fastify adapter the ranges
  overlap, equal in this run. In buffers Leyyo holds 213.5 MB and the Express adapter 213.6 MB, the
  answer once for each client; the Fastify adapter reports 640.2 MB, three times that. Leyyo's
  JavaScript heap is the smallest meanwhile, 37.8 to 39.8 MB against 41.2 to 41.3 MB and 43.2 to 46
  MB (the result file), so the difference lies outside the heap and the buffers; where is not looked
  into. The Express adapter was ahead in every earlier run whose ranges are given here but that of
  2026-12-10, by 3.5 MB on 2026-12-12 and 1.2 MB on 2026-12-27; the Fastify adapter was ahead on
  2026-12-27 (12.8 against 14.3 MB) and in two of the three runs of 2026-12-12.
- **Logged**: each of Leyyo's twelve runs of this table wrote three lines at `warn` when it started,
  the developer warning `leyyo.server.route.output.list` ("answers a plain array") for the three
  routes that answer a list (`/parts/top`, `/parts`, `/parts/labeled`), as on 2026-12-27; on
  2026-12-12 there was none. No other line at `warn` or above came, and no NestJS run wrote one.
  Leyyo's watch of the event loop (`leyyo.http.LoopWatch`, "the event loop was held") logs once a
  piece takes 1 s, and none of the three runs with 20 clients that ask for the whole answer at once
  has the line. How long the loop is held below that is not a figure of the command, on any of the
  three; it is read by hand (finding 12). The 100 normal requests of the row are sent 5 s after the
  clients asked, after the 20 answers were made, so the "meanwhile" columns do not show that time on
  any server.

## What the process keeps, after two forced collections

Once the clients of a count run have left, the command sends the application the IPC message
`gc`, which `commands/gc-on-message.cjs`, preloaded with `--expose-gc` on all three servers alike,
answers with two calls of `global.gc()`; a message and not a signal, since NestJS's shutdown hooks
would stop the application on `SIGUSR2`. One second later it reads the RSS with `ps` and
`heapUsed` from the probe of the application.

| The client                                | Server          | RSS after the clients left | RSS after two collections | `heapUsed` after two collections |
| ----------------------------------------- | --------------- | -------------------------- | ------------------------- | -------------------------------- |
| headers, one line a second, never the end | Leyyo           | 291.8 MB (288.5 to 314.8)  | 291.7 MB (289.2 to 315.6) | 40.2 MB                          |
| headers, one line a second, never the end | NestJS, Express | 288.8 MB (288.2 to 292.8)  | 289 MB (288.7 to 293.9)   | 42.9 MB                          |
| headers, one line a second, never the end | NestJS, Fastify | 299.7 MB (298.8 to 307.2)  | 299.8 MB (299.8 to 306.6) | 46.4 MB                          |
| connects and sends nothing                | Leyyo           | 310.2 MB (283.6 to 345.2)  | 310.3 MB (285 to 346)     | 40.2 MB                          |
| connects and sends nothing                | NestJS, Express | 291.3 MB (283.9 to 295.2)  | 292.3 MB (285.2 to 295.8) | 42.9 MB                          |
| connects and sends nothing                | NestJS, Fastify | 304.8 MB (302.6 to 307.4)  | 305.5 MB (302.9 to 308)   | 46.4 MB (43.6 to 46.4)           |
| reads nothing of the streamed catalog     | Leyyo           | 224.1 MB (223.4 to 234.2)  | 225.5 MB (225.2 to 235.6) | 39.9 MB                          |
| reads nothing of the streamed catalog     | NestJS, Express | 285.3 MB (284.5 to 295.3)  | 286.1 MB (285.5 to 296.3) | 42.6 MB                          |
| reads nothing of the streamed catalog     | NestJS, Fastify | 297.5 MB (292 to 298.6)    | 298.2 MB (293.9 to 299.2) | 46.1 MB                          |
| reads nothing of the 11 MB answer         | Leyyo           | 501.7 MB (495.2 to 539)    | 502.3 MB (496.9 to 540.3) | 39.9 MB (37.8 to 39.9)           |
| reads nothing of the 11 MB answer         | NestJS, Express | 485.4 MB (485 to 501.8)    | 486.1 MB (485.8 to 502.4) | 41.2 MB (41.1 to 41.2)           |
| reads nothing of the 11 MB answer         | NestJS, Fastify | 477.2 MB (468.8 to 541.3)  | 477.9 MB (470 to 542.9)   | 45.9 MB (43.2 to 45.9)           |

Median of 3 run(s), lowest to highest in brackets; the runs of the table above, after their
clients left.

- **What the heap keeps**: `heapUsed` after the collections is the stable figure: within each row
  the three runs agree to 0.1 MB on nine of the twelve rows, and on the other three one run is
  2.1 to 2.8 MB lower. Leyyo keeps 39.9 to 40.2 MB by the medians, the Express adapter 41.2 to 42.9
  MB, the Fastify adapter 45.9 to 46.4 MB. Leyyo keeps the smallest heap on every row, the ranges
  apart, 1.3 to 2.7 MB less than the Express adapter and 6 to 6.2 MB less than the Fastify adapter
  by the medians. The lead is smaller than on 2026-12-12, when Leyyo kept 35.9 to 38 MB: it kept
  about 2 MB more by 2026-12-27 already and the adapters did not; what the 2 MB are is not looked
  into.
- **The RSS** after the collections is within 1.4 MB of the reading before them by the medians,
  on every row of all three: RSS hardly drops after a collection, so it keeps the size V8 grew the
  heap to (see "The whole process, after the catalog was read twice" above) and is reported here,
  not compared.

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
| a socket timeout of 3 s for both readers | not needed for them; `socketTimeoutMs: 3_000`, an option of `.http(...)` since `@leyyo/server` 2.0.164 (by hand on `native` before), is taken, and the stall limit of 2 s cuts before it (nvl-t922)                                                                                                                                             | no option: `server.setTimeout(3_000)` by hand; both readers cut (nvl-t927)                                                                                                                                             | `connectionTimeout: 3_000`, an option of Fastify; both readers cut (nvl-t932)                                     |
| a limit on the number of connections     | `maxConnections: 100`, an option of `.http(...)`: 100 held, every further one closed as it comes, one warning for the first (nvl-t920)                                                                                                                                                                                                          | no option; `getHttpServer().maxConnections` by hand (not run)                                                                                                                                                          | no option of Fastify; the same by hand (not run)                                                                  |

The times of the tightened limits, from the command:

| The client                                                            | Leyyo                                                                 | NestJS, Express                                                            | NestJS, Fastify                                                            |
| --------------------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| connects and sends nothing, the limits alone                          | cut after 2.5 s, 408 leyyo.http.RequestTooSlowError with a JSON body  | cut after 29.9 s, 408 Request Timeout, no body                             | cut after 30 s, 408 Request Timeout with a JSON body                       |
| headers, one line a second, never the end, the limits alone           | cut after 2.5 s, 408 leyyo.http.RequestTooSlowError with a JSON body  | cut after 29.9 s, 408 Request Timeout, no body                             | cut after 30 s, 408 Request Timeout with a JSON body                       |
| a body of 4000 bytes, one byte a second, the limits alone             | cut after 4.5 s, 408 leyyo.http.RequestTooSlowError with a JSON body  | cut after 29.9 s, 408 Request Timeout, no body                             | cut after 30 s, 408 Request Timeout with a JSON body                       |
| one request answered, then idle, the limits alone                     | cut after 2 s, after its 200 OK                                       | cut after 2 s, after its 200 OK                                            | cut after 2 s, after its 200 OK                                            |
| connects and sends nothing, and the check every second                | cut after 3 s, 408 leyyo.http.RequestTooSlowError with a JSON body    | cut after 2.9 s, 408 Request Timeout, no body                              | cut after 3 s, 408 Request Timeout with a JSON body                        |
| headers, one line a second, never the end, and the check every second | cut after 2.9 s, 408 leyyo.http.RequestTooSlowError with a JSON body  | cut after 2.9 s, 408 Request Timeout, no body                              | cut after 3 s, 408 Request Timeout with a JSON body                        |
| a body of 4000 bytes, one byte a second, and the check every second   | cut after 4.9 s, 408 leyyo.http.RequestTooSlowError with a JSON body  | cut after 4.9 s, 408 Request Timeout, no body                              | cut after 5 s, 408 Request Timeout with a JSON body                        |
| one request answered, then idle, and the check every second           | cut after 2 s, after its 200 OK                                       | cut after 2 s, after its 200 OK                                            | cut after 2 s, after its 200 OK                                            |
| reads nothing of the streamed catalog, the limits alone               | cut after 2.1 s; 0 of 1 get the whole answer when they read after all | still held after 20.3 s; the whole answer is there when it reads after all | still held after 20.4 s; the whole answer is there when it reads after all |
| reads nothing of the 11 MB answer, the limits alone                   | cut after 2.1 s; 0 of 1 get the whole answer when they read after all | still held after 20.3 s; the whole answer is there when it reads after all | still held after 20.3 s; the whole answer is there when it reads after all |
| reads nothing of the streamed catalog, and a socket timeout of 3 s    | cut after 2.1 s; 0 of 1 get the whole answer when they read after all | cut after 9.4 s; 0 of 1 get the whole answer when they read after all      | cut after 9.4 s; 0 of 1 get the whole answer when they read after all      |
| reads nothing of the 11 MB answer, and a socket timeout of 3 s        | cut after 2.1 s; 0 of 1 get the whole answer when they read after all | cut after 9.4 s; 0 of 1 get the whole answer when they read after all      | cut after 9.4 s; 0 of 1 get the whole answer when they read after all      |

- **The limits alone**: Leyyo cuts the silent connection and the slow headers after 2.5 s and the
  slow body after 4.5 s, with its own 408; both NestJS adapters cut all three after 29.9 to 30 s, at
  the check of Node.js, not after 2 s or 4 s. The idle connection is cut after 2 s on all three, equal.
- **With the check every second**: 2.9 to 3 s for the silent connection and the slow headers, 4.9
  to 5 s for the slow body, 2 s for the idle connection, on all three. Equal. On Leyyo that is 0.5
  s later than with its own check of every 500 ms.
- **A streamed answer nobody reads**: Leyyo cuts it after 2.1 s (`streamWriteStallMs: 2_000`), and
  a client that reads after all gets 0.8 MB of the 11.2 MB; both NestJS adapters still hold it
  after 20 s.
- **A whole answer nobody reads**: Leyyo cuts it after 2.1 s by the same limit, and a client that
  reads after all gets 1.9 MB of the 11.2 MB; both NestJS adapters still hold it after 20 s.
- **A socket timeout of 3 s** cuts both non-readers after 9.4 s on both NestJS adapters, three times the value that was set; why is not looked into
  here. On Leyyo both are cut by its own limit first, after 2.1 s, so the socket timeout does not
  act in this run. A client that was cut and reads after all gets 0.8 MB of the stream on all
  three, and of the whole answer 1.9 MB on both adapters and 1.8 MB on Leyyo.

Lines without blanks and comments. The three limits: Leyyo 3 lines inside the `.http({ ... })`
call it has anyway (4 with `streamWriteStallMs`); NestJS on Express 4 lines (the server, cast
to `Server`, and three assignments); NestJS on Fastify 3 lines in the options of the adapter.
The check every second: 1 line in the same call on Leyyo (`timeoutCheckMs`,
`leyyo/src/tight/app-setup.service.ts`), 1 line and the cast on Express (`nest/src/tight.main.ts`), 1 line on Fastify
(`nest/src/tight-fastify.main.ts`). The socket timeout: 1 line on each. The whole applications:
Leyyo 290 lines in 16 files (the catalog 87, the orders 37, the shop setup 47, the tightened
setup 30, two entries 14, the probe of the suite 75), NestJS 196 lines in 12 files (the catalog
71, the orders 21, the module 10, four entries 49, the probe 45). `GET /parts/labeled` is 24 of
the catalog's lines on Leyyo and 26 on NestJS.

## What is checked, and what breaks silently

| Step                                              | Leyyo                                                                                                                                                                                                                                                                                                                                                                                                              | NestJS, Express                                                               | NestJS, Fastify                                                                      |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| the developer names no limit                      | the three limits are set and looked at every 15 s; a stream nobody reads is stopped after 60 s, a whole answer by the same limit (nvl-t919; run with 2 s in nvl-t922, with the 60 s in the command)                                                                                                                                                                                                                | Node's limits apply; an answer nobody reads has no limit (nvl-t924, nvl-t927) | a slow body has no limit at all, `requestTimeout` is `0`; nothing says so (nvl-t929) |
| a limit below 30 s                                | kept: the check moves with the limit (nvl-t921)                                                                                                                                                                                                                                                                                                                                                                    | taken without a word, acts at the next 30 s check (nvl-t926)                  | the same as Express (nvl-t931)                                                       |
| a client that reads nothing of a whole answer     | cut after `streamWriteStallMs` with one warning in a context of its request, with its method and path; the line has the correlation id its client got in the head of the answer, sent by the client or not (nvl-t922, finding 11)                                                                                                                                                                                  | nothing stops it and nothing is logged (nvl-t927)                             | the same as Express (nvl-t932)                                                       |
| a slow client is cut                              | one warning for each; a slow body's line and its 408 carry the `Correlation-Id` the request sent, or one new id for both, and its method and path; without the headers there is no request, and line and 408 carry the id of the application's context, the same for every such client (nvl-t921)                                                                                                                  | no log line, at any level the application writes by default (nvl-t926)        | none (nvl-t931)                                                                      |
| a streamed answer is written                      | nothing printed (nvl-t922; a `MaxListenersExceededWarning` for every streamed answer until `@leyyo/server` 2.0.79, finding 9)                                                                                                                                                                                                                                                                                      | nothing printed (read by hand, 2026-12-10)                                    | nothing printed (read by hand, 2026-12-10)                                           |
| a connection past `maxConnections`                | closed without a byte, a normal request too; one warning for the first, `connections past maxConnections were closed` with `dropped`, then at most one a minute by its README (nvl-t920; 21 closed, one line)                                                                                                                                                                                                      | not run                                                                       | not run                                                                              |
| the whole catalog is answered, 11 MB in one piece | the event loop is held 29 ms for each `GET /parts` (read by hand, not by the command, finding 12; 120 ms on `@leyyo/core` 2.0.175 and `@leyyo/server` 2.0.86); with 20 of them at once the watch logged nothing in the command; a watch warns, `the event loop was held` with `heldMs` and the routes, once a piece takes 1 s (`SERVER_LOOP_HOLD_WARN_MS`), which a busy machine reaches (nvl-t919 reads the line) | held 34 ms (by hand); no watch, nothing is logged however long                | held 26 ms (by hand); no watch                                                       |
| a socket timeout set by hand                      | it also cuts a request whose handler writes nothing for that long: a slow report, a long poll (Node.js documentation, not run)                                                                                                                                                                                                                                                                                     | the same                                                                      | the same                                                                             |

## Across the runs

The tables above are the run of 2026-12-29. Before it the command ran three times on 2026-12-12 on
one set of packages, at 12:15, 17:01 and 17:58 (`results/slow-client-2026-12-12.json` is the last),
once on 2026-12-13 (next section) and once on 2026-12-27 (`results/slow-client-2026-12-27.json`).
The rows that moved, by the medians:

| Row                                                    | Server          | 2026-12-12, 17:58 | 2026-12-27 | 2026-12-29 |
| ------------------------------------------------------ | --------------- | ----------------- | ---------- | ---------- |
| RSS of a connection with slow headers                  | Leyyo           | 10.1 kB           | 12.4 kB    | 12.5 kB    |
|                                                        | NestJS, Express | 13 kB             | 10.7 kB    | 10.8 kB    |
|                                                        | NestJS, Fastify | 10.8 kB           | 10.3 kB    | 12.8 kB    |
| RSS of a silent connection                             | Leyyo           | 9.4 kB            | 12.7 kB    | 12.1 kB    |
|                                                        | NestJS, Express | 11.5 kB           | 12.3 kB    | 11.1 kB    |
|                                                        | NestJS, Fastify | 10.8 kB           | 10.3 kB    | 10.4 kB    |
| RSS of a client that reads nothing of the 11 MB answer | Leyyo           | 16.2 MB           | 14.3 MB    | 14 MB      |
|                                                        | NestJS, Express | 12.7 MB           | 13.1 MB    | 13.5 MB    |
|                                                        | NestJS, Fastify | 11.9 MB           | 12.8 MB    | 12.2 MB    |
| `heapUsed` after two collections, slow headers         | Leyyo           | 38 MB             | 40.1 MB    | 40.2 MB    |
|                                                        | NestJS, Express | 42.8 MB           | 43 MB      | 42.9 MB    |
|                                                        | NestJS, Fastify | 46.2 MB           | 46.5 MB    | 46.4 MB    |
| normal requests, comparisons NestJS leads, of 16       |                 | 5                 | 1          | 2          |

On 2026-12-27 the Fastify adapter's range with slow headers (10.3 to 10.8 kB) was below Leyyo's (11.5
to 13.5 kB); on 2026-12-12 Leyyo's was below; on 2026-12-29 they overlap. Where the side differs
between the runs, the verdict is equal.

What held in all three runs of 2026-12-12: every time the
servers' limits make (74.9 s and 314.9 to 315 s on Leyyo against 89.9 to 90 s and 329.9 to 330 s, 60.1 to
60.3 s for both non-readers on Leyyo against still held after 150 s, Fastify's slow body still
open after 400.1 s, 2.4 to 2.5 s and 4.4 to 4.5 s against 29.9 to 30 s with the tightened limits,
2.9 to 3 s and 4.9 to 5 s on all three with the check every second); all 5000 connections held with no normal
request failed; the smallest process at the start on Leyyo; a client that reads nothing of the
whole answer costing more RSS on Leyyo than on the Express adapter; 4 MB of buffers for the
stream unread on all three; no line of Leyyo's watch of the event loop; and, in the two runs that
read it, the smallest retained heap on Leyyo, the same figures to 0.1 MB. What moved on that day, on the same
packages: on how many of the sixteen comparisons NestJS's range of a normal request is below Leyyo's
(none at 12:15, eleven at 17:01, five at 17:58); the client of the whole answer against the Fastify
adapter (Leyyo ahead at 12:15, Fastify at 17:01 and 17:58); the RSS of a connection with slow headers
or a silent one against the Fastify adapter, by tenths of a kilobyte; the slowest of the 100 normal
requests (NestJS ahead on none, one and three of the eight); and the RSS of the process once the
catalog was answered, about 310 MB in eight of Leyyo's twelve runs at 12:15 and 229 to 237 MB in
all twelve later.

## Again on `@leyyo/core` 2.0.226

2026-12-13 01:57–02:24, `@leyyo/core` 2.0.226 and `@leyyo/server` 2.0.109, load 1.4 to 5.4 (median
2.6); every run in `results/slow-client-2026-12-12-226.json` (the date of the file is UTC). The
cuts and their times are those of the run of 2026-12-12. Leyyo's process starts about 10 MB smaller
than before (100 to 101 MB against 109 to 112 MB; NestJS 116 to 128 MB), a connection that never
ends its headers costs 7.6 kB against 10 kB before (NestJS 11 to 13.5 kB), and one client that
reads nothing of the 11 MB answer costs 12.2 MB against 16.2 MB before (NestJS 10.6 and 10.9 MB).
The heap kept after two forced collections is 38.1 MB against 42.7 to 42.8 and 46.2 MB on NestJS,
as before.

Read by hand afterwards, at 03:10 (load 0.4 to 1.1), with the client of "The same catalog with a
changed field" below; the median, lowest to highest in brackets, of 10 for one request and of 5
for six at once:

| Read by hand                                              | Leyyo               | NestJS, Express     | NestJS, Fastify     |
| --------------------------------------------------------- | ------------------- | ------------------- | ------------------- |
| `GET /parts`: one request holds the event loop            | 30 ms (28.7–31.7)   | 25.4 ms (23.5–27.3) | 23.2 ms (13.1–29.6) |
| `GET /parts`: the whole request                           | 40.7 ms (39.0–42.3) | 36.1 ms (33.2–38.4) | 33.6 ms (21.5–41.2) |
| `GET /parts`: six at once, until all are answered         | 198 ms (175–203)    | 150 ms (148–161)    | 134 ms (131–144)    |
| `GET /parts/labeled`: one request holds the event loop    | 33 ms (31.6–34.7)   | 109 ms (108–112)    | 109 ms (107–113)    |
| `GET /parts/labeled`: six at once, until all are answered | 215 ms (192–222)    | 658 ms (644–703)    | 656 ms (639–667)    |

- **The plain catalog, one request**: NestJS on Express holds the loop a little less, 25.4
  against 30 ms with the ranges apart (1.2 times); against Fastify the ranges overlap. It was
  120 ms on `@leyyo/core` 2.0.175 and 29 ms on 2.0.180, so the last cuts changed nothing here.
- **The plain catalog, six at once**: NestJS ahead, 150 and 134 against 198 ms (1.3 and 1.5
  times), the ranges apart, as on 2026-12-10 (234 against 169 and 140 ms).
- **The catalog with a changed field**: Leyyo ahead, 3.3 times on one request and 3 times on six.

## Again on `@leyyo/core` 2.0.231

2026-12-14 10:15–10:24, `@leyyo/core` 2.0.231, read by hand with the same client, on a busier
machine: the load (1 min) was 4.3 to 2.1 at the start of the six runs, against 0.4 to 1.1 for the
table above. 2.0.231 answers literals, enums, unions of literals and dates from the compiled
output plan (server-534). The part DTOs of this topic have only texts and integers, so the change
does not reach them: no line of the output pipeline was logged on either route, before or now.

| Read by hand                                              | Leyyo               | NestJS, Express     | NestJS, Fastify     |
| --------------------------------------------------------- | ------------------- | ------------------- | ------------------- |
| `GET /parts`: one request holds the event loop            | 35.2 ms (30.8–39.0) | 30.2 ms (24.4–33.3) | 25.1 ms (20.5–32.0) |
| `GET /parts`: the whole request                           | 46.2 ms (43.1–49.4) | 41.6 ms (34.2–44.3) | 35.2 ms (30.4–41.4) |
| `GET /parts`: six at once, until all are answered         | 177 ms (175–194)    | 152 ms (144–154)    | 136 ms (124–138)    |
| `GET /parts/labeled`: one request holds the event loop    | 44.2 ms (31.0–48.9) | 120 ms (110–127)    | 118 ms (108–123)    |
| `GET /parts/labeled`: six at once, until all are answered | 208 ms (205–222)    | 632 ms (618–656)    | 613 ms (611–660)    |
| a small request beside them, p50 and p99                  | 0.17 and 0.31 ms    | 0.14 and 0.29 ms    | 0.14 and 0.28 ms    |
| RSS after the run (`GET /parts`)                          | 511 MB              | 408 MB              | 428 MB              |

The one-request rows are 4 to 11 ms slower on all three sides than at 03:10, which is the busier
machine, not the version. Six `GET /parts` at once is the one row that moved on Leyyo alone,
198 to 177 ms while Express stayed at 150 to 152; NestJS stays ahead there, 1.2 and 1.3 times.
The labeled catalog stays Leyyo's lead, about 2.7 and 3 times. Leyyo's RSS after the run is
about 100 MB above NestJS's.

## What an answer of `/parts` allocates, and `@leyyo/core` 2.0.233

Why Leyyo's RSS after six `GET /parts` at once is about 100 MB above NestJS's: a sampled heap
profile of one `GET /parts` (11 MB of JSON; V8's sampling heap profiler with the objects collected
later counted too, 2026-12-14, by hand). Allocated during the request:

| Allocated by                                              | Leyyo 2.0.231 | Leyyo 2.0.233 | NestJS, Express |
| --------------------------------------------------------- | ------------- | ------------- | --------------- |
| the JSON text of the answer                               | 18.3 MB       | 18.5 MB       | 17.9–18.5 MB    |
| the shelf that builds the parts (the same code each side) | 14.2 MB       | 14.7 MB       | 14.1 MB         |
| the output plan: copies of the objects and of the list    | 7.2 MB        | 1.4 MB        | –               |
| the output plan: `Object.keys` of every object            | 7.0 MB        | 6.6 MB        | –               |
| all of it                                                 | 55.8 MB       | 50.6 MB       | 39.2–39.5 MB    |
| the peak of `heapUsed` above its start                    | +46.5 MB      | +40 MB        | +29.4 to +36 MB |

Up to 2.0.231 the output plan of Leyyo answered every object with a new copy of its fields and
checked its keys with `Object.keys`; NestJS hands the controller's array to `JSON.stringify` as it
is. Six answers in flight add the copies up, and V8 keeps the pages it grew into, so the RSS
stays at that peak; after two forced collections Leyyo keeps the smallest heap ("What the process
keeps"). Since 2.0.233 an object whose values go out as they are is answered without a copy, and
a list of them too; the key arrays stay (a count without them was slower). Read by hand on
2.0.233 (10:47–10:58, load 4.5 to 2.4), as the table above: one `GET /parts` holds the loop
38.3 ms (35.5–41.3) against 31.5 and 26.8 ms; six at once 177 ms against 149 and 134 ms; the
labeled catalog 45.4 against 122 and 119 ms, six at once 223 against 638 and 637 ms; the RSS
after the `/parts` run 481 MB (511 on 2.0.231) against 412 and 365 MB. The time is unchanged,
the RSS 30 MB lower and still above NestJS's.

Again on `@leyyo/core` 2.0.235, `@leyyo/server` 2.0.111 and `@leyyo/server-node` 2.0.29 (less
garbage per request), 2026-12-14, by hand (13:58–14:08, load 2.3 to 4.0 after a load of 17 from
other programs, so the times are noisier) and one heap profile at a load of 2. One `GET /parts`
holds the loop 36.1 ms (31.4–39.8) against 29.0 and 23.6 ms; six at once 171 against 141 and 129
ms; the labeled catalog 43.8 against 112 and 113 ms. Allocated for one `/parts`: 50.8 MB, against
39.1 MB on Express (`Object.keys` 7.2 MB, the plan's copies 1.6 MB); the peak of `heapUsed` +31.2
MB against +35.9 MB, the peak of the RSS +82 MB against +64 MB. The RSS after the `/parts` run was
416 MB against 468 and 511 MB, the other order than on 2.0.233; one run each, and that value
differs by up to 100 MB from run to run, so it is not read as a change.

Again on `@leyyo/core` 2.0.236 (the output plan of a large list skips the date check of scalar
fields), 2026-12-14 14:45–14:47 by hand, load 3.2 to 3.1. One `GET /parts` holds the loop 34.6 ms
(32.4–38.5) against 32.1 ms (29.2–35.2) on Express and 28.1 ms (25.2–33.6) on Fastify: equal to
Express now, the ranges overlap (38.3 against 31.5 ms, apart, on 2.0.233); Fastify is still ahead.
Six at once 167 ms (159–169) against 153 (146–161) and 138 ms (136–141): NestJS ahead, the ranges
just apart. The labeled catalog 45.9 against 123 and 121 ms, six at once 208 against 637 and 623
ms. Allocated for one `/parts` 50.8 MB against 39.9 MB, as on 2.0.235: the change is in the time,
not the memory. The RSS after the `/parts` run 400 MB against 434 and 527 MB.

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
- **Equal with Fastify since `@leyyo/server` 2.0.164, the socket timeout is an option**:
  `socketTimeoutMs` of `.http(...)` against Fastify's `connectionTimeout` (nvl-t922, nvl-t932;
  2026-12-26); the Express adapter still takes it by hand on the server (nvl-t927). Leyyo no
  longer needs it for a client that does not read.
- **Equal on Fastify, the 408 has a JSON body** (nvl-t931, nvl-t921); Express sends Node's bare
  408 (nvl-t926).
- **Equal, nothing is printed for a streamed answer**: no warning of Node.js on Leyyo either
  since `@leyyo/server` 2.0.80 (nvl-t922, finding 9); both NestJS adapters print nothing (read
  by hand).
- **Equal, how long one whole catalog holds the event loop** (read by hand, not by the command,
  finding 12): one `GET /parts` holds it 34 ms on Express (20 to 39) and 26 ms on Fastify (17 to
  34), against 29 ms on Leyyo (26 to 32); the ranges overlap. The whole request takes 46 ms (31
  to 51) and 36 ms (26 to 45) against 40 ms (36 to 47). Leyyo's watch, which logs at 1 s, wrote
  nothing in the run of the command.
- **Ahead, six whole catalogs asked at once** (by hand): all six are answered after 169 ms on
  Express (162 to 179) and 140 ms on Fastify (130 to 152), against 234 ms on Leyyo (212 to 242),
  1.4 to 1.7 times as long.
- **Ahead, a small request on a kept-alive connection** (by hand, the median of 300): 0.16 ms on
  Express and 0.14 ms on Fastify against 0.23 ms on Leyyo; in the reading of `GET /parts/labeled`
  0.14 and 0.12 ms against 0.2 ms. 0.07 to 0.09 ms of a request.
- **Equal, the measured times with the check every second**: 3 s for slow headers and a silent
  connection, 5 s for a slow body, 2 s for the idle connection, on all three. With the defaults
  and with the tightened limits alone Leyyo cuts sooner (below).
- **Equal, 5000 slow connections**: all held on all three, no normal request failed, and the
  median of a normal request with them is above the one before them only once, on Fastify with
  slow headers (0.34 ms against 0.32 ms, the ranges overlapping).
- **Equal, what a connection with slow headers or a silent one costs**, against both adapters: 12.5
  kB of RSS on Leyyo (9.6 to 13.2) against 10.8 kB (10.6 to 10.9) on Express and 12.8 kB (11.1 to
  12.9) on Fastify with slow headers, 12.1 kB (9.7 to 12.4) against 11.1 kB (10.7 to 12.9) and 10.4
  kB (10.1 to 14) silent. Leyyo's lead of 2026-12-12 (10.1 and 9.4 kB) did not repeat.
- **Equal, a normal request**, as it differs between the runs: NestJS's range is below Leyyo's
  on two of the sixteen comparisons in this run (four rows, two adapters, before the slow clients
  and with them), by 0.15 and 0.14 ms by the medians; the other fourteen overlap, and Leyyo's is
  below on none. The medians of this run: 0.22 to 0.46 ms on Express and 0.26 to 0.46 ms on Fastify
  against Leyyo's 0.24 to 0.48 ms.
- **Ahead on Express, a client that reads nothing of the whole answer, while it is held**: 13.5 MB
  of RSS each (12.7 to 13.6) against Leyyo's 14 MB (13.8 to 14.1), 485 MB against 502 MB with 20 of
  them, 1.04 times as much on Leyyo, slight; the ranges are 0.2 MB apart. It was 1.28 times on
  2026-12-12 and 1.09 times on 2026-12-27 (14.3 against 13.1 MB, nvl-1059). Leyyo cuts such a client
  after 60 s; the adapter holds it.
- **Equal on Fastify, the same client, in this run**: 12.2 MB (12.2 to 14.7) against Leyyo's 14 MB
  (13.8 to 14.1), the ranges overlapping. Fastify was ahead on 2026-12-27 (12.8 against 14.3 MB) and
  in two of the three runs of 2026-12-12, Leyyo in the third.
- **Equal, a client that reads nothing of the stream, while it is held**: 4 MB of buffers on all
  three; the RSS per client (2.6 MB on Express, 2.5 MB on Fastify, 0.2 MB on Leyyo) is the move of
  the heap between two readings, not what the clients hold (above).
- **Equal on Express, the buffers of a whole answer nobody reads**: 213.6 MB for 20 clients
  against Leyyo's 213.5 MB, the answer once for each.
- **Equal, the slowest of the 100 normal requests**, on all eight comparisons; one request of a run
  each. NestJS was ahead on one of the eight on 2026-12-27 and on none, one and three in the runs of
  2026-12-12.

Where Leyyo is ahead: the three limits are named options with documented defaults, where NestJS
has none and its documentation no page for them; with the defaults slow headers and a silent
connection are cut after 74.9 s and a slow body after 315 s, where the adapters cut after 89.9 s and
Express after 330 s, the same limits looked at every 15 s instead of every 30 s; a limit below 30 s is
kept, cut after 2.5 s and 4.5 s in the run of the command and less than 6 s past 2 s and 4 s in the
test, where both adapters cut at Node's 30 s check (nvl-t921, nvl-t926, nvl-t931); the 408 is
Leyyo's error shape and each cut is logged once, where Express sends Node's bare 408 and neither
adapter logs (nvl-t921, nvl-t926, nvl-t931); the cut of a slow body is found by the
`Correlation-Id` its request sent, in the 408 and in the log, with its method and path (nvl-t921);
a whole answer nobody reads is cut after `streamWriteStallMs`, after 60.1 s with the defaults and
2.1 s with 2 s in the run, where both adapters still hold it after 150 s and until a socket
timeout is set, and the line of the cut has the `Correlation-Id` its client got (nvl-t922,
nvl-t927, nvl-t932); the number of connections has an option, `maxConnections`, where NestJS has a
property set by hand, and the first connection it closes is logged (nvl-t920); a held event loop
is reported with its routes, where NestJS has no watch (finding 12); a streamed answer nobody
reads is stopped by default, with a warning, after 60.3 s in the run, where both adapters still
hold it after 150 s (nvl-t922, nvl-t927, nvl-t932); against the Fastify adapter, a slow body has a
limit by default, 315 s in the run against still open after 400.1 s (nvl-t919, nvl-t929); the
process keeps the smallest heap once the clients left, `heapUsed` after two forced collections
39.9 to 40.2 MB against 41.2 to 42.9 MB and 45.9 to 46.4 MB, in every run that read it; the process
at its start is 110.1 to 114.3 MB against 115.7 to 125.4 MB; and, read by hand on 2026-12-10, the
catalog with a changed field (`GET /parts/labeled`): it holds the event loop 52 ms against 134 ms
on Express and 112 ms on Fastify, and six at once are answered after 235 ms against 705 ms and 685
ms. Each of the measured ones held in every run that measured it.

## Left as it is, on purpose

- **The idle connection, 72 s against Node's 5 s.** A server behind a load balancer keeps an
  idle connection longer than the balancer does (AWS's Application Load Balancer keeps 60 s by
  default); a server that closes first can close a connection the balancer is reusing at that
  moment, and the caller gets a 502. Fastify sets the same 72 s for this reason. A team without a
  balancer in front lowers it with `keepAliveTimeoutMs` of `.http(...)` (nvl-t924, nvl-t919).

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
   run of the command: cut after 60.1 s with the defaults and after 2.1 s with a limit of 2 s. Was, on 2.0.78: still held after 150 s and after 20 s; the 11 MB of `GET /parts` stayed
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
5. **A client that reads nothing of a whole answer costs a little more memory than on the Express
   adapter** (the command, 2026-12-29): 14 MB of RSS for each such client (13.8 to 14.1) against 13.5
   MB (12.7 to 13.6) on the Express adapter, the ranges 0.2 MB apart, and 12.2 MB (12.2 to 14.7) on
   the Fastify adapter, the ranges overlapping; 502 MB with 20 of them against 485 MB and 477 MB.
   Leyyo holds the answer once in buffers for each client (213.5 MB for 20), as the Express adapter
   does, where the Fastify adapter reports it three times, and its JavaScript heap is the smallest
   meanwhile (37.8 to 39.8 MB against 41.2 to 41.3 MB and 43.2 to 46 MB), so the difference lies
   elsewhere in the process; where is not looked into. Was, on 2026-12-27: 14.3 MB a client against
   13.1 MB and 12.8 MB. Was, on 2026-12-12 at 17:58: 16.2 MB a client (15.3 to 16.2) against 12.7 MB
   and 11.9 MB.
   Was, in the run of 17:01: 16.7 MB a client (15.7 to 17.3) against 13.6 MB and 13.5 MB. Was, in
   the run of 12:15: 15.5 MB a client (14.4 to 16.5) against 13.2 MB and 19.2 MB, Leyyo between the
   two adapters; the figures move by a few MB a client between runs. Was, on `@leyyo/core` 2.0.180
   and `@leyyo/server` 2.0.87 (2026-12-10): 19.8 MB a client (16.3 to 20.6), the ranges overlapping
   both adapters' (16.9 and 20.5 MB). Was, on `@leyyo/server` 2.0.86: 21.5 MB a client (20.6 to
   21.6). Was, on 2.0.78: 36.2 MB a client, 640.1 MB in buffers and a heap of 396 to 445 MB. Such a
   client is also cut after `streamWriteStallMs` (finding 2), so the memory is held for 60 s by
   default.
6. **A normal request is not slower than on NestJS by every run; the process keeps the smallest
   heap** (the command, 2026-12-29): a median of 0.24 to 0.48 ms for `GET /parts/top` on a new
   connection against 0.22 to 0.46 ms on the Express adapter and 0.26 to 0.46 ms on the Fastify
   adapter; NestJS's range is below Leyyo's on two of the sixteen comparisons, by 0.15 and 0.14 ms,
   and the other fourteen overlap. Was: NestJS ahead on one on 2026-12-27; on five, eleven and none in
   the runs of 2026-12-12 at 17:58, 17:01 and 12:15; on eight on `@leyyo/core` 2.0.180
   (2026-12-10); on ten on `@leyyo/server` 2.0.86. With the count moving between runs of the same
   packages, it is no verdict. `heapUsed` after two forced collections, once the clients left: 39.9
   to 40.2 MB against 41.2 to 42.9 MB and 45.9 to 46.4 MB, the smallest on every row; it was 35.9 to
   38 MB on 2026-12-12. At its start Leyyo's process is the smaller one, 110.1 to 114.3 MB against
   115.7 to 125.4 MB, as in every run. After one whole answer and one stream of the catalog Leyyo's
   process is at 217.4 to 221.1 MB of RSS in eight runs and at 255.5 to 275.6 MB in four, against
   214.6 to 236.9 MB and 224.7 to 252.4 MB; it was at 305.6 to 317.7 MB in eight of twelve on
   2026-12-12 at 12:15 and at 228.8 to 236.6 MB in all twelve at 17:58, with the same command and the
   same sample point, 1 s after about 20 requests. Which value a run lands in follows when V8 grew its
   heap, and the RSS after the forced collections follows it too, since RSS hardly drops after a
   collection. The developer of Leyyo finds a plateau of about 300 MiB on core 2.0.180, 2.0.196 and
   2.0.213 under a longer load, given back by V8 between 60 and 120 s of idle. The retained
   `heapUsed` is the figure that does not depend on it, and the RSS at that point is no verdict.
7. **No longer seen in the command: a socket timeout set by hand acts late.** With 3 s set on
   `native` and `streamWriteStallMs` of 2 s, the whole answer is cut by the stall limit after
   2.1 s, before the socket timeout. Was, on 2.0.78, where no limit reached the whole answer:
   cut after 9.6 s. Both NestJS adapters cut after 9.4 s. Whether a socket timeout alone
   still acts after three times its value on Leyyo is not run.
8. **Fixed in `@leyyo/server` 2.0.79: a stream read to its end logs no warning** (read by hand,
   2026-12-10: three whole reads of `GET /parts/feed`, no line at `warn`; and in the command
   none of the twelve count runs has the line, also on 2026-12-29). Was: every count run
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
12. **One whole catalog holds the event loop as long as on NestJS; six asked at once take 1.4 to
    1.7 times as long as on NestJS** (read by hand, not by the command: 2026-12-10 23:27,
    `@leyyo/core` 2.0.180 and `@leyyo/server` 2.0.87, a client on Node's `http` that is not in the
    repository, one server at a time, a load average of about 5 on 16 cores; the table is in "The
    same catalog with a changed field"). How long one `GET /parts` holds the loop, taken as the
    wait of a small request sent beside it, 10 times: 29 ms on Leyyo (26 to 32), 34 ms on the
    Express adapter (20 to 39), 26 ms on the Fastify adapter (17 to 34); the ranges overlap,
    equal. The whole `GET /parts`: 40 ms (36 to 47), 46 ms (31 to 51) and 36 ms (26 to 45), equal.
    Six `GET /parts` at once, until all are answered, 5 times: 234 ms on Leyyo (212 to 242), 169
    ms on Express (162 to 179), 140 ms on Fastify (130 to 152); NestJS is ahead, by 65 and 94 ms.
    A small request on a kept-alive connection, 300 times, the median: 0.23 ms on Leyyo, 0.16 ms
    on Express, 0.14 ms on Fastify. With a changed field (`GET /parts/labeled`) Leyyo's hold is
    the shorter one, 52 ms against 134 ms and 112 ms. Was, on `@leyyo/core` 2.0.175 and
    `@leyyo/server` 2.0.86 (read the same way, a load average of about 10): one `GET /parts` held
    the loop 120 ms on Leyyo (108 to 141) against 14 ms (13 to 17) and 19 ms (12 to 22), and six
    at once took 1.1 s (0.74 to 1.9) against 134 ms on both adapters. The adapters' own figures
    moved between the two readings on unchanged packages, from 14 and 19 ms to 34 and 26 ms: that
    is the noise of a reading by hand. Leyyo watches its loop and NestJS does not: at 1 s in one
    piece (`SERVER_LOOP_HOLD_WARN_MS`) it logs `leyyo.http.LoopWatch`, "the event loop was held",
    with `heldMs` and the routes. nvl-t919 and nvl-t922 allow that one line when it names `GET
/parts` and no other line at `warn`, since a run of the whole repository on `@leyyo/server`
    2.0.82 logged it once; a hold that does not name it fails them. In the command none of the
    three runs with 20 `GET /parts` at once logged the line. The command itself has no figure for
    the loop, on any of the three.

## The same catalog with a changed field

Both applications answer the catalog a second time, `GET /parts/labeled`: the same 100 000 parts
with every `sku` in lower case (`VELO-000000` is sent as `velo-000000`), changed on the way out
and not in what the shelf keeps, so the plain answer and the one with a changed field can be read
side by side. The suite has the facts; the times are read by hand, they are not rows of the
command.

|                           | Leyyo (nvl-t987)                                                                                                                                                                                 | NestJS, Express and Fastify (nvl-t988)                                                                                               |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| How it is written         | a second DTO, `velo.shop.LabeledPart`, with a pipe in `response` mode on `sku`; the pipe is the sample's own, three lines of `definePipe` of `@leyyo/core`; `@Output('velo.shop.LabeledPart[]')` | a class `LabeledPart` with class-transformer's `@Transform` on `sku`; the route under `@UseInterceptors(ClassSerializerInterceptor)` |
| What the handler returns  | the plain objects of the shelf, as `GET /parts` does                                                                                                                                             | instances of the class, made once at the first read and kept by the shelf; a plain object would be sent unchanged                    |
| The answer                | 200, 100 000 parts, the first `velo-000000`; `GET /parts` still answers `VELO-000000`                                                                                                            | the same on both adapters                                                                                                            |
| Which path wrote the body | the compiled plan of the DTO, for `GET /parts` and for `GET /parts/labeled`: with `LOG_LEVEL=debug` neither handler logs `leyyo.core.handler.output-pipeline` (`@leyyo/core` 2.0.180)            | not told by the framework                                                                                                            |

`@leyyo/rule-pipe` has `Lowercase`, but a pipe runs in the mode of its definition and that one is
an input pipe (`beforeValidate`); its only pipe in `response` mode is `ToJsonString`. So the
sample defines the pipe itself, as the NestJS side writes its function into `@Transform`.

Read by hand on 2026-12-10 at 23:27 (`@leyyo/core` 2.0.180, `@leyyo/server` 2.0.87; the same
NestJS packages as above), by a client on Node's `http` that is not in the repository, one
server at a time, a load average of about 5 on 16 cores; 100 000 parts, 11.2 MB. The median,
lowest to highest in brackets: of 10 for one request, of 5 for six at once; the small request
300 times.

| Read by hand                                                    | Leyyo               | NestJS, Express     | NestJS, Fastify     |
| --------------------------------------------------------------- | ------------------- | ------------------- | ------------------- |
| `GET /parts`: one request holds the event loop                  | 29 ms (26 to 32)    | 34 ms (20 to 39)    | 26 ms (17 to 34)    |
| `GET /parts`: the whole request                                 | 40 ms (36 to 47)    | 46 ms (31 to 51)    | 36 ms (26 to 45)    |
| `GET /parts`: six at once, until all are answered               | 234 ms (212 to 242) | 169 ms (162 to 179) | 140 ms (130 to 152) |
| a small request on a kept-alive connection, median              | 0.23 ms             | 0.16 ms             | 0.14 ms             |
| `GET /parts/labeled`: one request holds the event loop          | 52 ms (48 to 59)    | 134 ms (126 to 141) | 112 ms (108 to 120) |
| `GET /parts/labeled`: the whole request                         | 64 ms (59 to 70)    | 144 ms (135 to 149) | 121 ms (118 to 130) |
| `GET /parts/labeled`: six at once, until all are answered       | 235 ms (220 to 252) | 705 ms (698 to 735) | 685 ms (671 to 699) |
| a small request, in the reading of `GET /parts/labeled`, median | 0.2 ms              | 0.14 ms             | 0.12 ms             |

- **The plain catalog, one request**: equal. The hold of the event loop and the whole request
  overlap on all three.
- **The plain catalog, six at once**: NestJS is ahead on both adapters, 169 ms and 140 ms against
  234 ms, 1.4 and 1.7 times as long on Leyyo; the ranges do not overlap. Read again on 2026-12-27
  at 14:52 at a load average of 1.3 to 1.5 (`@leyyo/core` 2.0.319, `@leyyo/server` 2.0.167; the
  same reading, 7 times, each server alone): 159 ms (134 to 163) and 162 ms (132 to 165) on Leyyo
  in two runs, 149 ms (113 to 152) on Express and 136 ms (100 to 142) on Fastify. Against Express
  the ranges overlap, equal; Fastify is ahead by 1.17 times, slight (nvl-1059).
- **The catalog with a changed field**: Leyyo is ahead on both adapters. One request holds the
  loop 52 ms against 134 ms and 112 ms (2.6 and 2.2 times as long on NestJS), the whole request
  takes 64 ms against 144 ms and 121 ms, and six at once are answered after 235 ms against 705 ms
  and 685 ms (3 and 2.9 times); no ranges overlap. The NestJS side is class-transformer under
  `ClassSerializerInterceptor`, with the instances made once before the reading.
- **What the changed field adds**: on Leyyo 23 ms to the hold of one request and nothing to six at
  once (234 ms and 235 ms); on NestJS 100 ms on Express and 86 ms on Fastify to the hold, and six
  at once go from 169 ms to 705 ms and from 140 ms to 685 ms.
- **A small request**: NestJS is ahead on both adapters, by 0.07 to 0.09 ms in the first reading
  and 0.06 to 0.08 ms in the second; a median of 300 each, without a range.
- **Against the reading before** (`@leyyo/core` 2.0.175 and `@leyyo/server` 2.0.86, a load average
  of about 10): one `GET /parts` held the loop 120 ms on Leyyo (108 to 141) against 14 ms and 19
  ms, and six at once took 1.1 s against 134 ms. As the developer of Leyyo reports, `@leyyo/core`
  2.0.178 to 2.0.180 write the body through a plan compiled for the DTO class, and with
  `LOG_LEVEL=debug` neither handler logs `leyyo.core.handler.output-pipeline` (nvl-t987). The
  adapters' own figures moved between the two readings on unchanged packages, from 14 and 19 ms to
  34 and 26 ms for the hold: a reading by hand has that much noise, and a difference of that size
  is not a finding.

## What the numbers do not say

- One machine, loopback, one process per server; a real slow client is far away and behind a
  proxy or a load balancer that has limits of its own, which usually act first.
- The limits are those of `node:http`; HTTP/2, TLS handshakes and WebSocket connections are not
  covered.
- The catalog answer is written by Leyyo for its `@Output` type (through a plan compiled for the
  DTO class, as its developer reports) and by NestJS with plain serialization (class-transformer
  for `GET /parts/labeled`); what that costs while non-readers are served shows in the "meanwhile"
  columns and is not a row of its own.
- The figures read by hand (the hold of the event loop, six at once, `GET /parts/labeled`) are one
  reading by a client that is not in the repository, so nobody can run them again from here; the
  adapters' own figures moved by 7 to 20 ms between two such readings.
- RSS is read with `ps` and includes what the collector has not given back; the per-connection
  figure is the difference of two readings divided by the connections. It follows when V8 grew its
  heap, also after two forced collections, since RSS hardly drops after one; `heapUsed` after the
  collections is the figure that does not.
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
requests one after another before and meanwhile; (4) once the clients have left, RSS again, then
two forced collections in the application (the IPC message `gc`, `commands/gc-on-message.cjs`)
and, 1 s later, RSS and `heapUsed`; three runs per row, the median and the lowest and highest.
The connections of a row are opened in waves of 50, each wave after the server
counts the ones before it, so the listen queue of the kernel (128 on macOS) never resets one
before the application accepted it. It writes `results/slow-client-<date>.json` (Node.js,
platform, CPU, package versions, parameters, every run; no host or user name) and prints the
tables above.

The real run holds up to 5000 sockets on each side and, in the non-reader rows, up to 0.8 GB in
the application. It needs a file descriptor limit above the number of connections
(`ulimit -n`); when the server or the command can open no more, the "held at once" column shows
fewer than asked. Nothing else should load the machine meanwhile.

The run of the tables is that of 2026-12-29, on an Apple M3 Max (16 cores, 64 GB, macOS, `darwin
24.2.0 arm64`): 1591 s, a load average of 1.9 before and 2.2 after it, nothing else measured
meanwhile, on the versions of "Tested" above.

Before it the command ran three times on 2026-12-12, on the same machine, on power, on `@leyyo/core` 2.0.216 and `@leyyo/server` 2.0.105, with the file
descriptor limit of the shell raised to 65536 (`ulimit -n 65536`); each run replaced the result
file of the one before.

| Run            | Took   | Load average (16 cores)                                                                                                                                                                                                                             |
| -------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 12:15          | 1539 s | 3.61 at the start, falling to 1.14; no forced collections yet                                                                                                                                                                                       |
| 17:01          | 1592 s | 3.28 at the start; in the last minutes macOS's Spotlight indexer (`mdworker`) took it to about 49 (49.92 at the end), during the count rows of the Fastify adapter                                                                                  |
| 17:58 to 18:25 | 1591 s | quiet but for three moments: 9.9 at the start falling to 4 within about 1.5 minutes, while Leyyo's cuts with the defaults (timeouts of 60 to 330 s) ran; 4.7 once at 18:08; Spotlight using about 0.5 to 1 core at 18:20 to 18:22, the load below 2 |

The run of 17:58 was the run of record of that day; its load was sampled every 30 s. The figures of
the other two are quoted as "the run of 12:15" and "the run of 17:01". The times of the
last part of the run of 17:01 were read on a loaded machine, and a verdict that rests on such a part
is not taken from it; the heap and RSS figures do not depend on the load. Leyyo's cuts with the
defaults in the run of 17:58 (74.9 s, 314.9 s, 60.1 s and 60.3 s) are those of the quiet run of
12:15 to 0.2 s. The run of 2026-12-10, on `@leyyo/core` 2.0.180 and `@leyyo/server` 2.0.87, had a
load average of about 10 at the start and about 6.5 at the end, with other programs running; its
result stays in `results/slow-client-2026-12-10.json`.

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
