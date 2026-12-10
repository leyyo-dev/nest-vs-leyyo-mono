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
`@nestjs/platform-express` (Express 5.3.0) and `@nestjs/platform-fastify` (Fastify 5.12.8) 12.6.3,
class-validator 0.15.1, class-transformer 0.5.1; `@leyyo/core` 2.0.180, `@leyyo/server` 2.0.87 on
`@leyyo/server-node` 2.0.25, `@leyyo/common-http` 2.0.69, `@leyyo/security` 2.0.34. The suite and
the command ran on these versions. The route `GET /parts/labeled` (nvl-t987, nvl-t988) is not a
row of the command; its times are read by hand (see "The same catalog with a changed field").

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
| connects and sends nothing                | cut after 74.9 s, 408 leyyo.http.RequestTooSlowError with a JSON body  | cut after 89.9 s, 408 Request Timeout, no body                              | cut after 89.9 s, 408 Request Timeout with a JSON body                      |
| headers, one line a second, never the end | cut after 74.9 s, 408 leyyo.http.RequestTooSlowError with a JSON body  | cut after 89.9 s, 408 Request Timeout, no body                              | cut after 89.9 s, 408 Request Timeout with a JSON body                      |
| a body of 4000 bytes, one byte a second   | cut after 315 s, 408 leyyo.http.RequestTooSlowError with a JSON body   | cut after 329.9 s, 408 Request Timeout, no body                             | still open after 400.2 s                                                    |
| one request answered, then idle           | cut after 73 s, after its 200 OK                                       | cut after 6 s, after its 200 OK                                             | cut after 73 s, after its 200 OK                                            |
| reads nothing of the streamed catalog     | cut after 60.5 s; 0 of 3 get the whole answer when they read after all | still held after 150.2 s; the whole answer is there when it reads after all | still held after 150.1 s; the whole answer is there when it reads after all |
| reads nothing of the 11 MB answer         | cut after 60.5 s; 0 of 3 get the whole answer when they read after all | still held after 150.2 s; the whole answer is there when it reads after all | still held after 150.1 s; the whole answer is there when it reads after all |

3 connection(s) of each kind at once on one process; watched for 400 s, the clients that do not read for 150 s each.

The senders are timed by the client, the two clients that do not read by asking the server
twice a second, so their times are good to about a second. The three connections of a kind were
opened together and were cut together.

- **Silent and slow headers**: cut after 74.9 s on Leyyo and after 89.9 s on both NestJS adapters,
  not after the 60 s of `headersTimeout`: the limit, then the next check, which Leyyo runs every
  15 s and Node.js every 30 s. The limit is the same; Leyyo cuts 15 s sooner.
- **A slow body**: cut after 315 s on Leyyo and after 329.9 s on the Express adapter, the 300 s
  and the next check; again 15 s apart. On the Fastify adapter all three were still open when the
  watch ended after 400 s.
- **An idle connection**: cut after 6 s on the Express adapter, after 73 s on Leyyo and on the
  Fastify adapter.
- **What the client gets**: Leyyo's `408 leyyo.http.RequestTooSlowError` with a JSON body, Node's
  bare `408 Request Timeout` on the Express adapter, a 408 with a JSON body on the Fastify
  adapter. Leyyo logged one warning for each of its nine cuts, the NestJS adapters nothing.
- **A streamed answer nobody reads**: Leyyo cut all three after 60.5 s and logged one warning for
  each; a client that reads after all then gets 0.8 MB of the 11.2 MB. Both NestJS adapters still
  held all three after 150 s, and the whole answer was there for a client that read after all.
- **A whole answer nobody reads**: Leyyo cut all three after 60.5 s, by the same limit, and logged
  one warning for each; a client that reads after all then gets 2.3 to 4.9 MB of the 11.2 MB. Both
  NestJS adapters still held all three after 150 s, and the whole answer was there for a client
  that read after all.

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
| headers, one line a second, never the end | Leyyo           | 5000 of 5000 | 107.1 MB (106.2 to 107.3) | 215.4 MB (213.2 to 217.3) | 259.3 MB (257.8 to 261.5) | 9.1 kB (9 to 9.1)      | 10.9 MB (0.3 to 10.9)       | 0.3 ms (0.29 to 0.44)           | 0.34 ms (0.26 to 0.36) | 1.2 ms (0.74 to 3.82)  | 0      |
| headers, one line a second, never the end | NestJS, Express | 5000 of 5000 | 115.9 MB (114 to 118.1)   | 237.6 MB (212 to 239.6)   | 284.4 MB (258.1 to 291.3) | 9.6 kB (9.4 to 10.6)   | 11 MB                       | 0.33 ms (0.32 to 0.34)          | 0.33 ms (0.2 to 0.34)  | 2.99 ms (0.92 to 4.29) | 0      |
| headers, one line a second, never the end | NestJS, Fastify | 5000 of 5000 | 123.6 MB (121.4 to 124.1) | 248.9 MB (246.1 to 250)   | 298.5 MB (296.8 to 299.7) | 10.4 kB (9.9 to 10.4)  | 0.3 MB                      | 0.29 ms (0.25 to 0.29)          | 0.3 ms (0.29 to 0.31)  | 3.64 ms (2.92 to 3.66) | 0      |
| connects and sends nothing                | Leyyo           | 5000 of 5000 | 109.3 MB (106 to 109.7)   | 221.3 MB (217.9 to 305.6) | 271.5 MB (260.4 to 350.4) | 9.2 kB (8.7 to 10.3)   | 0.3 MB (0.3 to 10.9)        | 0.43 ms (0.41 to 0.43)          | 0.38 ms (0.35 to 0.41) | 3.89 ms (1.59 to 3.95) | 0      |
| connects and sends nothing                | NestJS, Express | 5000 of 5000 | 117.9 MB (117.8 to 118.5) | 231.5 MB (231.3 to 233.4) | 286.2 MB (286 to 288.2)   | 11.2 kB                | 11 MB                       | 0.22 ms (0.2 to 0.23)           | 0.21 ms (0.19 to 0.33) | 1.72 ms (1.03 to 1.93) | 0      |
| connects and sends nothing                | NestJS, Fastify | 5000 of 5000 | 121.9 MB (119.3 to 122)   | 247.5 MB (245 to 250.2)   | 300.2 MB (296 to 304.8)   | 10.4 kB (10.2 to 11.7) | 0.3 MB                      | 0.32 ms (0.3 to 0.36)           | 0.32 ms                | 3.88 ms (2.6 to 4.16)  | 0      |
| reads nothing of the streamed catalog     | Leyyo           | 20 of 20     | 108.2 MB (104.9 to 109.4) | 217.6 MB (217.3 to 304.3) | 221.7 MB (221 to 338.2)   | 0.2 MB (0.2 to 1.7)    | 4 MB (4 to 14.7)            | 0.42 ms (0.42 to 0.43)          | 0.41 ms                | 2.15 ms (1.95 to 2.32) | 0      |
| reads nothing of the streamed catalog     | NestJS, Express | 20 of 20     | 116.9 MB (114.8 to 118.4) | 230.7 MB (215.6 to 236.8) | 316.1 MB (219.5 to 319.4) | 4 MB (0.2 to 4.4)      | 14.7 MB                     | 0.36 ms (0.36 to 0.39)          | 0.33 ms (0.33 to 0.35) | 1.8 ms (1.38 to 4.3)   | 0      |
| reads nothing of the streamed catalog     | NestJS, Fastify | 20 of 20     | 122.1 MB (121.7 to 122.4) | 245.3 MB (228.2 to 251.3) | 333.1 MB (232.5 to 335.4) | 4.2 MB (0.2 to 4.4)    | 4 MB                        | 0.27 ms (0.26 to 0.35)          | 0.21 ms (0.19 to 0.25) | 0.91 ms (0.81 to 0.94) | 0      |
| reads nothing of the 11 MB answer         | Leyyo           | 20 of 20     | 107.2 MB (105.8 to 107.7) | 215.7 MB (211.6 to 219.7) | 608.1 MB (546.1 to 627.2) | 19.8 MB (16.3 to 20.6) | 213.5 MB                    | 0.42 ms (0.26 to 0.44)          | 0.27 ms (0.23 to 0.38) | 1.39 ms (1.26 to 2.03) | 0      |
| reads nothing of the 11 MB answer         | NestJS, Express | 20 of 20     | 116.3 MB (114.8 to 117.8) | 236.2 MB (212.6 to 237.6) | 570.2 MB (555 to 576.2)   | 16.9 MB (16.7 to 17.1) | 213.6 MB                    | 0.35 ms (0.35 to 0.38)          | 0.33 ms (0.33 to 0.35) | 5.53 ms (5.34 to 6.32) | 0      |
| reads nothing of the 11 MB answer         | NestJS, Fastify | 20 of 20     | 121.8 MB (120.4 to 122.8) | 246.6 MB (245.7 to 248.7) | 658.2 MB (630.6 to 694)   | 20.5 MB (19.2 to 22.4) | 640.2 MB                    | 0.24 ms (0.18 to 0.32)          | 0.25 ms (0.2 to 0.32)  | 0.84 ms (0.84 to 1.77) | 0      |

Median of 3 run(s), lowest to highest in brackets; each run a fresh process; 100 normal requests one after another, each on a new connection; RSS read with `ps`, the buffers from `process.memoryUsage()` of the application.

Each column is the median of its own three values, so "RSS with them" less "RSS before" is not
exactly the per-connection column times the connections. "RSS at the start" is read right after
the process listens; "RSS before" after the catalog was read once as a whole answer and once as
a stream (see the method).

- **Held**: 5000 of 5000 on all three, in every run, and 20 of 20 non-readers; no normal request
  failed meanwhile on any row. Equal.
- **What 5000 slow connections cost**: 43 to 57 MB of RSS on every server. Per connection with
  slow headers: Leyyo 9.1 kB (9 to 9.1), the Express adapter 9.6 kB (9.4 to 10.6), the Fastify
  adapter 10.4 kB (9.9 to 10.4). Leyyo's range is below both, by 0.5 and 1.3 kB by the medians,
  which is 2.4 and 6.3 MB with 5000 of them. Silent connections: Leyyo 9.2 kB (8.7 to 10.3), the
  Express adapter 11.2 kB in all three runs, the Fastify adapter 10.4 kB (10.2 to 11.7): Leyyo is
  below the Express adapter, by 2 kB a connection and 9.8 MB with 5000, and equal with the Fastify
  adapter, the ranges overlap. In the run before this one (`@leyyo/server` 2.0.86, the same day)
  the three ranges overlapped on both rows.
- **The whole process, at the start**: Leyyo's is the smallest, 104.9 to 109.7 MB against 114 to
  118.5 MB on the Express adapter and 119.3 to 124.1 MB on the Fastify adapter.
- **The whole process, after the catalog was read twice**: ten of Leyyo's twelve runs stand at
  211.6 to 221.3 MB and two at 304.3 and 305.6 MB; nine of the Express adapter's at 230.7 to 239.6
  MB and three at 212 to 215.6 MB; eleven of the Fastify adapter's at 245 to 251.3 MB and one at
  228.2 MB. By the medians of the four rows Leyyo's is the smallest, 215.4 to 221.3 MB against
  230.7 to 237.6 MB and 245.3 to 248.9 MB. By the ranges Leyyo and the Express adapter are equal
  on all four rows; against the Fastify adapter Leyyo is below on two rows (slow headers and the
  whole answer, 211.6 to 219.7 MB against 245.7 to 250 MB) and overlaps on the two others, through
  its one run at 304 to 306 MB on each. The two reads add 106 to 112 MB to Leyyo's process in ten
  runs and 195 and 196 MB in two, 94 to 124 MB to the Express adapter's and 106 to 131 MB to the
  Fastify adapter's. With 5000 connections held Leyyo stands at 257.8 to 271.5 MB in five runs and
  at 350.4 MB in one, against 258.1 to 291.3 MB and 296 to 304.8 MB. In Leyyo's two higher runs
  the JavaScript heap is 104 and 105 MB with the clients held, where its ten others have 43 to 84
  MB (the result file). In the run on 2.0.86 Leyyo's process was the largest here, 284 to 368 MB
  against 214 to 240 MB and 228 to 255 MB. Between the two runs, as the developer of Leyyo
  reports, `@leyyo/core` 2.0.178 to 2.0.180 write the body of a handler through a plan compiled
  for its DTO class, and `@leyyo/server` 2.0.87 no longer reads a request without a body through
  the async iterator; the NestJS packages are the same in both runs.
- **Normal requests meanwhile**: with 5000 slow connections held the median of a normal request is
  at most 0.04 ms above the one before them, on every server: Leyyo 0.34 ms against 0.3 ms with
  slow headers and 0.38 ms against 0.43 ms with silent connections, the Express adapter 0.33 ms
  against 0.33 ms and 0.21 ms against 0.22 ms, the Fastify adapter 0.3 ms against 0.29 ms and 0.32
  ms against 0.32 ms. On the two rows of the clients that do not read no median meanwhile is above
  the one before, but the Fastify adapter's with the whole answer (0.25 ms against 0.24 ms).
  Between the servers there are sixteen comparisons (four rows, two adapters, before the slow
  clients and with them): NestJS is ahead on eight, the ranges overlap on the eight others, Leyyo
  is ahead on none. Before the slow clients NestJS is ahead on the silent row, 0.22 ms (0.2 to
  0.23) on Express and 0.32 ms (0.3 to 0.36) on Fastify against Leyyo's 0.43 ms (0.41 to 0.43),
  and on the row of the stream, 0.36 ms (0.36 to 0.39) and 0.27 ms (0.26 to 0.35) against 0.42 ms
  (0.42 to 0.43). With the clients held it is ahead on the same two rows: 0.21 ms (0.19 to 0.33)
  and 0.32 ms against 0.38 ms (0.35 to 0.41), and 0.33 ms (0.33 to 0.35) and 0.21 ms (0.19 to
  0.25) against 0.41 ms. That is 0.06 to 0.21 ms of a request on a new loopback connection. Equal,
  the ranges overlap: the row of slow headers and the row of the whole answer, on both adapters,
  before and meanwhile; by the medians Leyyo's 0.3 ms before the slow headers lies between the
  adapters' 0.33 and 0.29 ms, and its 0.27 ms with the whole answer unread between 0.33 and 0.25
  ms. The rows of slow headers and of silent connections measure the same thing before the clients
  come (a fresh process, the catalog read twice), and their medians differ by 0.13 ms on Leyyo
  (0.3 and 0.43 ms) and by 0.11 ms on the Express adapter (0.33 and 0.22 ms): a difference of
  about 0.1 ms between two rows is within what three runs repeat. In the run on 2.0.86 NestJS was
  ahead on ten of the sixteen.
- **The slowest of the 100 requests meanwhile** is one request of a run and stays below 7 ms
  everywhere. With slow headers Leyyo's 1.2 ms (0.74 to 3.82), the Express adapter's 2.99 ms (0.92
  to 4.29) and the Fastify adapter's 3.64 ms (2.92 to 3.66) overlap, equal; with silent
  connections too (3.89 ms, 1.59 to 3.95; 1.72 ms, 1.03 to 1.93; 3.88 ms, 2.6 to 4.16). With the
  stream unread Leyyo's 2.15 ms (1.95 to 2.32) overlaps the Express adapter's 1.8 ms (1.38 to 4.3)
  and is above the Fastify adapter's 0.91 ms (0.81 to 0.94); with the whole answer unread Leyyo's
  1.39 ms (1.26 to 2.03) is below the Express adapter's 5.53 ms (5.34 to 6.32) and overlaps the
  Fastify adapter's 0.84 ms (0.84 to 1.77).
- **20 clients that read nothing of the stream**, 5 s after they asked (Leyyo stops them after 60
  s, see above): 0.2 MB of RSS each on Leyyo (0.2 to 1.7), 4 MB (0.2 to 4.4) on the Express
  adapter, 4.2 MB (0.2 to 4.4) on the Fastify adapter; the process stands at 222 MB, 316 MB and
  333 MB. The ranges overlap, equal: every server has a run at 0.2 MB a client; Leyyo has two and
  its third at 1.7 MB, each adapter one and its two others at 4 to 4.4 MB. By the medians such a
  client costs 3.8 and 4 MB less on Leyyo, 76 and 80 MB with 20 of them. The runs above 0.2 MB are
  those whose JavaScript heap is 104 to 127 MB, against 52 to 64 MB in the others (the result
  file). Which run lands where is not steady over three runs: in the run on 2.0.86, on the same
  NestJS packages, the Express adapter had two runs of three at 0.3 MB and the Fastify adapter all
  three at 4 MB. In buffers: 4 MB on Leyyo in two runs and 14.7 MB in one, 14.7 MB on Express, 4
  MB on Fastify.
- **20 clients that read nothing of the whole answer**, 5 s after they asked (Leyyo cuts them
  after 60 s, see above): 19.8 MB of RSS each on Leyyo (16.3 to 20.6), 16.9 MB (16.7 to 17.1) on
  the Express adapter, 20.5 MB (19.2 to 22.4) on the Fastify adapter; the process stands at 608
  MB, 570 MB and 658 MB. Leyyo's range overlaps both adapters', equal. By the medians such a
  client costs 2.9 MB less on the Express adapter than on Leyyo, 58 MB with 20 of them, and 0.7 MB
  more on the Fastify adapter. In the run on 2.0.86 Leyyo's 21.5 MB (20.6 to 21.6) was above the
  Express adapter's range. In buffers Leyyo holds 213.5 MB and the Express adapter 213.6 MB, the
  answer once for each client; the Fastify adapter holds 640.2 MB, three times that. The
  JavaScript heap meanwhile is 43 MB on Leyyo in two runs and 84 MB in the third, 85 to 106 MB on
  Express and 110 to 174 MB on Fastify (the result file).
- **Logged**: none of Leyyo's twelve runs of this table wrote a line at `warn` or above, and no
  NestJS run wrote one. Leyyo's watch of the event loop (`leyyo.http.LoopWatch`, "the event loop
  was held") logs once a piece takes 1 s, and none of the three runs with 20 clients that ask for
  the whole answer at once has the line. How long the loop is held below that is not a figure of
  the command, on any of the three; it is read by hand (finding 12). The 100 normal requests of
  the row are sent 5 s after the clients asked, after the 20 answers were made, so the "meanwhile"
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
| connects and sends nothing, the limits alone                          | cut after 2.5 s, 408 leyyo.http.RequestTooSlowError with a JSON body  | cut after 29.9 s, 408 Request Timeout, no body                             | cut after 30 s, 408 Request Timeout with a JSON body                       |
| headers, one line a second, never the end, the limits alone           | cut after 2.5 s, 408 leyyo.http.RequestTooSlowError with a JSON body  | cut after 29.9 s, 408 Request Timeout, no body                             | cut after 30 s, 408 Request Timeout with a JSON body                       |
| a body of 4000 bytes, one byte a second, the limits alone             | cut after 4.4 s, 408 leyyo.http.RequestTooSlowError with a JSON body  | cut after 29.9 s, 408 Request Timeout, no body                             | cut after 30 s, 408 Request Timeout with a JSON body                       |
| one request answered, then idle, the limits alone                     | cut after 2 s, after its 200 OK                                       | cut after 2 s, after its 200 OK                                            | cut after 2 s, after its 200 OK                                            |
| connects and sends nothing, and the check every second                | cut after 3 s, 408 leyyo.http.RequestTooSlowError with a JSON body    | cut after 3 s, 408 Request Timeout, no body                                | cut after 3 s, 408 Request Timeout with a JSON body                        |
| headers, one line a second, never the end, and the check every second | cut after 3 s, 408 leyyo.http.RequestTooSlowError with a JSON body    | cut after 3 s, 408 Request Timeout, no body                                | cut after 3 s, 408 Request Timeout with a JSON body                        |
| a body of 4000 bytes, one byte a second, and the check every second   | cut after 5 s, 408 leyyo.http.RequestTooSlowError with a JSON body    | cut after 5 s, 408 Request Timeout, no body                                | cut after 5 s, 408 Request Timeout with a JSON body                        |
| one request answered, then idle, and the check every second           | cut after 2 s, after its 200 OK                                       | cut after 2 s, after its 200 OK                                            | cut after 2 s, after its 200 OK                                            |
| reads nothing of the streamed catalog, the limits alone               | cut after 2.5 s; 0 of 1 get the whole answer when they read after all | still held after 20.2 s; the whole answer is there when it reads after all | still held after 20.1 s; the whole answer is there when it reads after all |
| reads nothing of the 11 MB answer, the limits alone                   | cut after 2.5 s; 0 of 1 get the whole answer when they read after all | still held after 20.2 s; the whole answer is there when it reads after all | still held after 20.1 s; the whole answer is there when it reads after all |
| reads nothing of the streamed catalog, and a socket timeout of 3 s    | cut after 2.5 s; 0 of 1 get the whole answer when they read after all | cut after 9.1 s; 0 of 1 get the whole answer when they read after all      | cut after 9 s; 0 of 1 get the whole answer when they read after all        |
| reads nothing of the 11 MB answer, and a socket timeout of 3 s        | cut after 2.5 s; 0 of 1 get the whole answer when they read after all | cut after 9.1 s; 0 of 1 get the whole answer when they read after all      | cut after 9.1 s; 0 of 1 get the whole answer when they read after all      |

- **The limits alone**: Leyyo cuts the silent connection and the slow headers after 2.5 s and the
  slow body after 4.4 s, with its own 408; both NestJS adapters cut all three after 29.9 to 30 s,
  at the check of Node.js, not after 2 s or 4 s. The idle connection is cut after 2 s on all
  three, equal.
- **With the check every second**: 3 s for the silent connection and the slow headers, 5 s for the
  slow body, 2 s for the idle connection, on all three. Equal. On Leyyo that is 0.5 to 0.6 s later
  than with its own check of every 500 ms.
- **A streamed answer nobody reads**: Leyyo cuts it after 2.5 s (`streamWriteStallMs: 2_000`), and
  a client that reads after all gets 0.8 MB of the 11.2 MB; both NestJS adapters still hold it
  after 20 s.
- **A whole answer nobody reads**: Leyyo cuts it after 2.5 s by the same limit, and a client that
  reads after all gets 1.8 MB of the 11.2 MB; both NestJS adapters still hold it after 20 s.
- **A socket timeout of 3 s** cuts both non-readers after 9 to 9.1 s on both NestJS adapters,
  three times the value that was set; why is not looked into here. On Leyyo both are cut by its
  own limit first, after 2.5 s, so the socket timeout does not act in this run. A client that was
  cut and reads after all gets 0.8 MB of the stream and 1.7 to 2 MB of the whole answer, on all
  three.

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
- **Equal, 5000 slow connections**: all held on all three, no normal request failed, and on every
  server the median of a normal request with them is at most 0.04 ms above the one before them (on
  Leyyo 0.04 ms higher with slow headers and 0.05 ms lower with silent connections, on Express the
  same and 0.01 ms lower, on Fastify 0.01 ms higher and the same).
- **Equal on Fastify, what a silent connection costs**: 10.4 kB of RSS (10.2 to 11.7) against
  Leyyo's 9.2 kB (8.7 to 10.3); the ranges overlap. On the three other comparisons of a slow
  connection Leyyo's range is the lower one (below).
- **Ahead, a normal request, on half of the comparisons**: on the silent row and on the row of the
  stream, on both adapters, before the slow clients and with them, eight of sixteen: a median of
  0.21 to 0.36 ms on Express and 0.21 to 0.32 ms on Fastify against Leyyo's 0.38 to 0.43 ms, 0.06
  to 0.21 ms of a request. Equal on the eight others, the ranges overlap: the row of slow headers
  and the row of the whole answer.
- **Equal on Express, the size of the process once the catalog was answered**: 212 to 239.6 MB
  after one whole answer and one stream of the catalog, against Leyyo's 211.6 to 221.3 MB in ten
  runs and 304.3 and 305.6 MB in two; the ranges overlap on all four rows, and by the medians
  Leyyo's is 10 to 22 MB lower. Equal on Fastify on two of the four rows (the silent row and the
  row of the stream, through Leyyo's one run above 300 MB on each).
- **Equal, a client that reads nothing of the whole answer, while it is held**: 16.9 MB of RSS
  each on Express (16.7 to 17.1) and 20.5 MB on Fastify (19.2 to 22.4) against Leyyo's 19.8 MB
  (16.3 to 20.6); the ranges overlap. By the medians Express is 2.9 MB a client lower, 570 MB
  against 608 MB with 20 of them. Leyyo cuts such a client after 60 s; the adapters hold it.
- **Equal, a client that reads nothing of the stream, while it is held**: 4 MB of RSS each on
  Express (0.2 to 4.4) and 4.2 MB on Fastify (0.2 to 4.4) against Leyyo's 0.2 MB (0.2 to 1.7); the
  ranges overlap, every server has a run at 0.2 MB.
- **Equal on Express, the buffers of a whole answer nobody reads**: 213.6 MB for 20 clients
  against Leyyo's 213.5 MB, the answer once for each.

Where Leyyo is ahead: the three limits are named options with documented defaults, where NestJS
has none and its documentation no page for them; with the defaults slow headers and a silent
connection are cut after 74.9 s and a slow body after 315 s, where the adapters cut after 89.9 s
and 329.9 s, the same limits looked at every 15 s instead of every 30 s; a limit below 30 s is
kept, cut after 2.5 s and 4.4 s in the run of the command and less than 6 s past 2 s and 4 s in
the test, where both adapters cut at Node's 30 s check (nvl-t921, nvl-t926, nvl-t931); the 408 is
Leyyo's error shape and each cut is logged once, where Express sends Node's bare 408 and neither
adapter logs (nvl-t921, nvl-t926, nvl-t931); the cut of a slow body is found by the
`Correlation-Id` its request sent, in the 408 and in the log, with its method and path (nvl-t921);
a whole answer nobody reads is cut after `streamWriteStallMs`, after 60.5 s with the defaults and
2.5 s with 2 s in the run, where both adapters still hold it after 150 s and until a socket
timeout is set, and the line of the cut has the `Correlation-Id` its client got (nvl-t922,
nvl-t927, nvl-t932); the number of connections has an option, `maxConnections`, where NestJS has a
property set by hand, and the first connection it closes is logged (nvl-t920); a held event loop
is reported with its routes, where NestJS has no watch (finding 12); a streamed answer nobody
reads is stopped by default, with a warning, after 60.5 s in the run, where both adapters still
hold it after 150 s (nvl-t922, nvl-t927, nvl-t932); against the Fastify adapter, a slow body has a
limit by default, 315 s in the run against still open after 400 s (nvl-t919, nvl-t929); a
connection with slow headers costs 9.1 kB of RSS (9 to 9.1) against 9.6 kB (9.4 to 10.6) and 10.4
kB (9.9 to 10.4), and a silent one 9.2 kB (8.7 to 10.3) against the Express adapter's 11.2 kB,
which is 2.4 to 9.8 MB with 5000 of them; the process at its start is 104.9 to 109.7 MB against
114 to 124.1 MB; against the Fastify adapter, the process once the catalog was answered, on two of
the four rows (211.6 to 219.7 MB against 245.7 to 250 MB); and, read by hand, the catalog with a
changed field (`GET /parts/labeled`): it holds the event loop 52 ms against 134 ms on Express and
112 ms on Fastify, and six at once are answered after 235 ms against 705 ms and 685 ms.

## Findings against Leyyo

1. **Fixed in `@leyyo/server` 2.0.79: a limit below 30 s is kept** (nvl-t921). The server looks
   a quarter of the smaller limit apart (500 ms for 2 s and 4 s, 15 s with the defaults), and
   `timeoutCheckMs` of `.http(...)` names another interval (nvl-t923). In the run of the
   command limits of 2 s and 4 s cut after 2.5 s and 4.4 s, and the defaults of 60 s and 300 s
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
5. **A client that reads nothing of a whole answer costs as much memory as on both adapters by the
   ranges, and more than on the Express adapter by the medians** (the command): 19.8 MB of RSS for
   each such client (16.3 to 20.6) against 16.9 MB (16.7 to 17.1) on the Express adapter and 20.5
   MB (19.2 to 22.4) on the Fastify adapter, 608 MB with 20 of them against 570 MB and 658 MB.
   Leyyo holds the answer once in buffers for each client (213.5 MB for 20), as the Express
   adapter does, where the Fastify adapter holds it three times, and its JavaScript heap is 43 to
   84 MB against 85 to 106 MB and 110 to 174 MB. Was, on 2.0.86: 21.5 MB a client (20.6 to 21.6),
   above the Express adapter's range. Was, on 2.0.78: 36.2 MB a client, 640.1 MB in buffers and a
   heap of 396 to 445 MB. Such a client is also cut after `streamWriteStallMs` (finding 2), so the
   memory is held for 60 s by default.
6. **A normal request is slower than on NestJS on half of the comparisons; the process once the
   catalog was answered is no longer the larger one** (the command): a median of 0.38 to 0.43 ms
   for `GET /parts/top` on a new connection against 0.21 to 0.36 ms on the eight of the sixteen
   comparisons where the ranges of the runs do not overlap (the silent row and the row of the
   stream, both adapters, before the slow clients and with them), 0.06 to 0.21 ms of a request;
   equal on the eight others (see the reading of the table). With 5000 slow connections held
   Leyyo's median is 0.04 ms higher than before them with slow headers and 0.05 ms lower with
   silent connections. After one whole answer and one stream of the catalog the process is at
   211.6 to 221.3 MB of RSS in ten of twelve runs and at 304.3 and 305.6 MB in two, against 212 to
   239.6 MB on the Express adapter and 228.2 to 251.3 MB on the Fastify adapter: equal with
   Express by the ranges, below Fastify on two of the four rows. At its start Leyyo's process is
   the smaller one, 104.9 to 109.7 MB against 114 to 124.1 MB. Was, on 2.0.86: 284 to 368 MB once
   the catalog was answered, above both adapters (214 to 255 MB), and NestJS ahead for a normal
   request on ten of the sixteen comparisons.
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
  234 ms, 1.4 and 1.7 times as long on Leyyo; the ranges do not overlap.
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

The run of 2026-12-10 started at 23:51 local time and took 1539 s (26 minutes) on an Apple M3 Max
(16 cores, 64 GB, macOS, `darwin 24.2.0 arm64`), with the file descriptor limit of the shell
raised to 65536 (`ulimit -n 65536`). The machine was not idle: other programs ran throughout, with
a load average of about 10 at the start (about 14 over the five minutes before it), falling to
about 6.5 at the end, on 16 cores. The run before it, on `@leyyo/core` 2.0.175 and `@leyyo/server`
2.0.86 the same day, had a load average of about 3.5 to 6.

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
