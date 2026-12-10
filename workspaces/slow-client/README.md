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
node workspaces/slow-client/commands/measure.cjs             # the times and the memory, about 27 minutes
node workspaces/slow-client/commands/measure.cjs --quick     # the same steps in about 4 minutes, to see it work
```

It needs no container and writes no file but its result. Three servers are compared: Leyyo on
`@leyyo/server-node`, NestJS on the Express adapter (its default), and NestJS on the Fastify
adapter as the community row.

Tested (2026-12-10): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/core`, `@nestjs/common`,
`@nestjs/platform-express` (Express 5.3.0) and `@nestjs/platform-fastify` (Fastify 5.12.8)
12.6.3, class-validator 0.15.1, class-transformer 0.5.1; `@leyyo/core` 2.0.170, `@leyyo/server`
2.0.81 on `@leyyo/server-node` 2.0.25, `@leyyo/common-http` 2.0.67, `@leyyo/security` 2.0.34.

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

| Limit of `node:http`                          | Leyyo (nvl-t919)                                         | NestJS, Express (nvl-t924) | NestJS, Fastify (nvl-t929) |
| --------------------------------------------- | -------------------------------------------------------- | -------------------------- | -------------------------- |
| `headersTimeout`, the headers of a request    | 60 s, set by Leyyo                                       | 60 s, Node's default       | 60 s, Node's default       |
| `requestTimeout`, the whole request           | 300 s, set by Leyyo                                      | 300 s, Node's default      | **none**: Fastify sets `0` |
| `keepAliveTimeout`, an idle connection        | 72 s, set by Leyyo                                       | 5 s, Node's default        | 72 s, set by Fastify       |
| `timeout`, a socket without a byte either way | none                                                     | none                       | none                       |
| the check of the first two                    | every 15 s, set by Leyyo: a quarter of the smaller limit | every 30 s, Node's default | every 30 s, Node's default |
| `maxConnections`                              | none; an option of `.http(...)` (nvl-t920)               | none                       | none                       |
| a streamed answer nobody reads                | 60 s (`streamWriteStallMs`)                              | no limit                   | no limit                   |
| a whole answer nobody reads                   | the same 60 s (its README; run with 2 s, nvl-t922)       | no limit                   | no limit                   |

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

The times, counts and memory of this section, of "How many connections a process holds" and of
the measured table of "Tightening it" are of 2026-12-10 with `@leyyo/server` 2.0.78, before the
fixes of 2.0.79 that "Findings against Leyyo" names (limits kept, the unread whole answer cut,
bytes written once); the suite above runs on 2.0.81.

What the suite asserts, without the clock: after 8 s every slow client is still held on all
three, and a normal request is answered meanwhile; only the idle connection of the Express
adapter is closed by then (nvl-t919, nvl-t924, nvl-t929). Nothing is logged at `warn` or above
meanwhile, with one exception the Leyyo test allows and reads: a line of the watch of the event
loop that names `GET /parts`, which comes only when the machine is busy (finding 12). The times,
from the command:

| The client                                | Leyyo                                                                       | NestJS, Express                                                             | NestJS, Fastify                                                             |
| ----------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| connects and sends nothing                | cut after 90 s, 408 Request Timeout, no body                                | cut after 89.9 s, 408 Request Timeout, no body                              | cut after 89.9 s, 408 Request Timeout with a JSON body                      |
| headers, one line a second, never the end | cut after 90 s, 408 Request Timeout, no body                                | cut after 89.9 s, 408 Request Timeout, no body                              | cut after 89.9 s, 408 Request Timeout with a JSON body                      |
| a body of 4000 bytes, one byte a second   | cut after 330 s, 408 Request Timeout, no body                               | cut after 329.9 s, 408 Request Timeout, no body                             | still open after 400.1 s                                                    |
| one request answered, then idle           | cut after 73 s, after its 200 OK                                            | cut after 6 s, after its 200 OK                                             | cut after 73 s, after its 200 OK                                            |
| reads nothing of the streamed catalog     | cut after 60.4 s; 0 of 3 get the whole answer when they read after all      | still held after 150.1 s; the whole answer is there when it reads after all | still held after 150.1 s; the whole answer is there when it reads after all |
| reads nothing of the 11 MB answer         | still held after 150.1 s; the whole answer is there when it reads after all | still held after 150.1 s; the whole answer is there when it reads after all | still held after 150.1 s; the whole answer is there when it reads after all |

3 connection(s) of each kind at once on one process; watched for 400 s, the clients that do not read for 150 s each.

The senders are timed by the client, the two clients that do not read by asking the server
twice a second, so their times are good to about a second. The three connections of a kind were
opened together and were cut together.

- **Silent and slow headers**: cut after 90 s on all three (89.9 s on both NestJS adapters), not
  after the 60 s of `headersTimeout`: the limit, then the next check of Node.js. Equal.
- **A slow body**: cut after 330 s on Leyyo and 329.9 s on the Express adapter, the 300 s and the
  next check; equal. On the Fastify adapter all three were still open when the watch ended after
  400 s.
- **An idle connection**: cut after 6 s on the Express adapter, after 73 s on Leyyo and on the
  Fastify adapter.
- **A streamed answer nobody reads**: Leyyo cut all three after 60.4 s and logged one warning for
  each; a client that reads after all then gets 0.8 MB of the 11.2 MB. Both NestJS adapters still
  held all three after 150 s, and the whole answer was there for a client that read after all.
- **A whole answer nobody reads**: still held after 150 s on all three; equal.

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

| The client                                | Server          | Held at once | RSS before                | RSS with them              | RSS per connection     | in buffers (`arrayBuffers`) | `GET /parts/top` before, median | meanwhile, median      | meanwhile, slowest     | failed |
| ----------------------------------------- | --------------- | ------------ | ------------------------- | -------------------------- | ---------------------- | --------------------------- | ------------------------------- | ---------------------- | ---------------------- | ------ |
| headers, one line a second, never the end | Leyyo           | 5000 of 5000 | 321.7 MB (318.1 to 362.6) | 361.8 MB (359 to 404.6)    | 8.4 kB (8.2 to 8.6)    | 0.3 MB (0.3 to 11)          | 0.39 ms (0.35 to 0.54)          | 0.35 ms (0.29 to 0.37) | 5.33 ms (1.7 to 5.6)   | 0      |
| headers, one line a second, never the end | NestJS, Express | 5000 of 5000 | 236.1 MB (235.6 to 241.4) | 285.5 MB (284.5 to 286)    | 10.2 kB (8.8 to 10.2)  | 11 MB                       | 0.29 ms (0.24 to 0.3)           | 0.27 ms (0.24 to 0.28) | 1.51 ms (0.89 to 2.68) | 0      |
| headers, one line a second, never the end | NestJS, Fastify | 5000 of 5000 | 253.1 MB (252.3 to 253.2) | 300.2 MB (299.4 to 300.4)  | 9.6 kB (9.5 to 9.9)    | 0.3 MB                      | 0.21 ms (0.21 to 0.22)          | 0.21 ms (0.2 to 0.22)  | 1.07 ms (0.92 to 1.49) | 0      |
| connects and sends nothing                | Leyyo           | 5000 of 5000 | 360.3 MB (321.9 to 361.8) | 402.3 MB (358.3 to 405.6)  | 8.3 kB (7.5 to 9.3)    | 11 MB (0.3 to 11)           | 0.38 ms (0.34 to 0.49)          | 0.42 ms (0.41 to 0.47) | 2 ms (1.88 to 6.75)    | 0      |
| connects and sends nothing                | NestJS, Express | 5000 of 5000 | 240.6 MB (236.4 to 242.7) | 285.8 MB (283.5 to 289.4)  | 8.8 kB (8.8 to 10.9)   | 11 MB                       | 0.26 ms (0.24 to 0.28)          | 0.27 ms (0.21 to 0.29) | 0.99 ms (0.91 to 1.46) | 0      |
| connects and sends nothing                | NestJS, Fastify | 5000 of 5000 | 251.5 MB (250.2 to 254)   | 300.2 MB (299 to 304)      | 10 kB (9.5 to 10.8)    | 0.3 MB                      | 0.21 ms (0.2 to 0.24)           | 0.21 ms (0.21 to 0.24) | 1.61 ms (0.88 to 1.75) | 0      |
| reads nothing of the streamed catalog     | Leyyo           | 20 of 20     | 361.2 MB (361.1 to 361.6) | 447.3 MB (447.1 to 447.8)  | 4.3 MB                 | 27.5 MB                     | 0.37 ms (0.34 to 0.42)          | 0.35 ms (0.33 to 0.48) | 1.47 ms (1.41 to 1.6)  | 0      |
| reads nothing of the streamed catalog     | NestJS, Express | 20 of 20     | 241.7 MB (236 to 241.9)   | 323.5 MB (315.6 to 323.5)  | 4.1 MB (4 to 4.1)      | 14.7 MB                     | 0.28 ms (0.26 to 0.28)          | 0.25 ms (0.23 to 0.28) | 1.2 ms (0.99 to 4.75)  | 0      |
| reads nothing of the streamed catalog     | NestJS, Fastify | 20 of 20     | 250.3 MB (248.3 to 251.8) | 327.1 MB (324.2 to 330.6)  | 3.8 MB (3.8 to 4)      | 4 MB                        | 0.2 ms (0.2 to 0.24)            | 0.24 ms (0.2 to 0.25)  | 0.94 ms (0.91 to 1.13) | 0      |
| reads nothing of the 11 MB answer         | Leyyo           | 20 of 20     | 361.6 MB (359.5 to 362.9) | 1086.3 MB (1075.4 to 1093) | 36.2 MB (35.8 to 36.6) | 640.1 MB                    | 0.4 ms (0.36 to 0.42)           | 0.38 ms (0.32 to 0.44) | 0.97 ms (0.88 to 1.12) | 0      |
| reads nothing of the 11 MB answer         | NestJS, Express | 20 of 20     | 235.2 MB (234.9 to 239.6) | 619.5 MB (611.4 to 647.9)  | 19.2 MB (18.6 to 20.6) | 213.6 MB                    | 0.27 ms (0.23 to 0.28)          | 0.22 ms (0.21 to 0.23) | 2.85 ms (1.77 to 3.49) | 0      |
| reads nothing of the 11 MB answer         | NestJS, Fastify | 20 of 20     | 252.8 MB (226.9 to 253.5) | 680.3 MB (666.3 to 774.6)  | 22.7 MB (20.7 to 26.1) | 640.2 MB                    | 0.23 ms (0.18 to 0.25)          | 0.22 ms (0.2 to 0.22)  | 0.92 ms (0.88 to 1.39) | 0      |

Median of 3 run(s), lowest to highest in brackets; each run a fresh process; 100 normal requests one after another, each on a new connection; RSS read with `ps`, the buffers from `process.memoryUsage()` of the application.

Each column is the median of its own three values, so "RSS with them" less "RSS before" is not
exactly the per-connection column times the connections.

- **Held**: 5000 of 5000 on all three, in every run, and 20 of 20 non-readers; no normal request
  failed meanwhile on any row. Equal.
- **What 5000 slow connections cost**: 36 to 53 MB of RSS on every server. Per connection with
  slow headers: Leyyo 8.4 kB (8.2 to 8.6), the Express adapter 10.2 kB (8.8 to 10.2), the Fastify
  adapter 9.6 kB (9.5 to 9.9); Leyyo is the lowest and the ranges do not overlap, a difference of
  6 to 9 MB over 5000 connections. Silent connections: Leyyo 8.3 kB (7.5 to 9.3) and the Express
  adapter 8.8 kB (8.8 to 10.9) overlap, equal; the Fastify adapter 10 kB (9.5 to 10.8).
- **The whole process**: Leyyo's is the largest before any slow client, 318 to 363 MB against 235
  to 243 MB on the Express adapter and 227 to 254 MB on the Fastify adapter, so with 5000
  connections held it stands at 358 to 406 MB against 284 to 289 MB and 299 to 304 MB. Leyyo's
  runs of one row start in two groups, about 320 MB and about 361 MB (its buffers 0.3 MB and
  11 MB): the command reads `/parts` once before this sample, and whether the buffers of that
  11 MB answer were collected by then decides between the two (explained by the Leyyo side on
  2026-12-10; not a difference between starts).
- **Normal requests meanwhile**: on every row of every server the median with the slow
  connections held lies inside the range of the median before them: none of the three slows
  down. The medians themselves: Leyyo 0.37 to 0.40 ms, the Express adapter 0.26 to 0.29 ms, the
  Fastify adapter 0.20 to 0.23 ms; NestJS is ahead on both adapters, by 0.1 to 0.2 ms of a
  request on a new loopback connection.
- **The slowest of the 100 requests meanwhile** is one request of a run and stays below 7 ms
  everywhere. With slow headers Leyyo's 5.33 ms (1.7 to 5.6) overlaps the Express adapter's
  1.51 ms (0.89 to 2.68) and is above the Fastify adapter's 1.07 ms (0.92 to 1.49); with silent
  connections Leyyo's 2 ms (1.88 to 6.75) is above both (0.91 to 1.46 and 0.88 to 1.75); with the
  whole answer unread Leyyo's 0.97 ms (0.88 to 1.12) is below the Express adapter's 2.85 ms (1.77
  to 3.49) and equal to the Fastify adapter's 0.92 ms (0.88 to 1.39).
- **20 clients that read nothing of the stream**, 5 s after they asked (Leyyo stops them after
  60 s, see above): 4.3 MB of RSS each on Leyyo, 4.1 MB (4 to 4.1) on the Express adapter, 3.8 MB
  (3.8 to 4) on the Fastify adapter. NestJS is ahead by 0.2 to 0.5 MB a client.
- **20 clients that read nothing of the whole answer**: 36.2 MB of RSS each on Leyyo (35.8 to
  36.6), 19.2 MB (18.6 to 20.6) on the Express adapter, 22.7 MB (20.7 to 26.1) on the Fastify
  adapter; the process stands at 1086 MB, 620 MB and 680 MB. NestJS is ahead on both adapters:
  such a client costs Leyyo 10 to 18 MB more. In buffers the Express adapter holds 213.6 MB, the
  answer once for each client; Leyyo and the Fastify adapter hold 640 MB, three times that. The
  JavaScript heap of Leyyo is 396 to 445 MB meanwhile, against 105 to 107 MB and 110 to 216 MB
  (the result file). The Fastify row has the widest range: one run at 774.6 MB, the two others
  at 666.3 and 680.3 MB.
- **Logged**: each of Leyyo's twelve runs of this table wrote one line at `warn` or above, the
  NestJS runs none. The line was looked up afterwards: `leyyo.http.ReplyStream`, "a stream was not
  written to its end", logged for the warm-up read of the feed although the client got all of
  it (finding 8). It does not belong to the slow clients; the suite finds none with 300
  connections (nvl-t920).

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

| The client                                                            | Leyyo                                                                      | NestJS, Express                                                            | NestJS, Fastify                                                            |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| connects and sends nothing, the limits alone                          | cut after 30 s, 408 Request Timeout, no body                               | cut after 29.9 s, 408 Request Timeout, no body                             | cut after 29.9 s, 408 Request Timeout with a JSON body                     |
| headers, one line a second, never the end, the limits alone           | cut after 30 s, 408 Request Timeout, no body                               | cut after 29.9 s, 408 Request Timeout, no body                             | cut after 29.9 s, 408 Request Timeout with a JSON body                     |
| a body of 4000 bytes, one byte a second, the limits alone             | cut after 30 s, 408 Request Timeout, no body                               | cut after 29.9 s, 408 Request Timeout, no body                             | cut after 29.9 s, 408 Request Timeout with a JSON body                     |
| one request answered, then idle, the limits alone                     | cut after 2 s, after its 200 OK                                            | cut after 2 s, after its 200 OK                                            | cut after 2 s, after its 200 OK                                            |
| connects and sends nothing, and the check every second                | cut after 3 s, 408 Request Timeout, no body                                | cut after 3 s, 408 Request Timeout, no body                                | cut after 3 s, 408 Request Timeout with a JSON body                        |
| headers, one line a second, never the end, and the check every second | cut after 3 s, 408 Request Timeout, no body                                | cut after 3 s, 408 Request Timeout, no body                                | cut after 3 s, 408 Request Timeout with a JSON body                        |
| a body of 4000 bytes, one byte a second, and the check every second   | cut after 5 s, 408 Request Timeout, no body                                | cut after 5 s, 408 Request Timeout, no body                                | cut after 5 s, 408 Request Timeout with a JSON body                        |
| one request answered, then idle, and the check every second           | cut after 2 s, after its 200 OK                                            | cut after 2 s, after its 200 OK                                            | cut after 2 s, after its 200 OK                                            |
| reads nothing of the streamed catalog, the limits alone               | cut after 2.5 s; 0 of 1 get the whole answer when they read after all      | still held after 20.1 s; the whole answer is there when it reads after all | still held after 20.1 s; the whole answer is there when it reads after all |
| reads nothing of the 11 MB answer, the limits alone                   | still held after 20.1 s; the whole answer is there when it reads after all | still held after 20.1 s; the whole answer is there when it reads after all | still held after 20.1 s; the whole answer is there when it reads after all |
| reads nothing of the streamed catalog, and a socket timeout of 3 s    | cut after 2.5 s; 0 of 1 get the whole answer when they read after all      | cut after 9 s; 0 of 1 get the whole answer when they read after all        | cut after 9 s; 0 of 1 get the whole answer when they read after all        |
| reads nothing of the 11 MB answer, and a socket timeout of 3 s        | cut after 9.6 s; 0 of 1 get the whole answer when they read after all      | cut after 9 s; 0 of 1 get the whole answer when they read after all        | cut after 9 s; 0 of 1 get the whole answer when they read after all        |

- **The limits alone**: silent, slow headers and a slow body are cut after 30 s on all three
  (29.9 s on both NestJS adapters), not after 2 s or 4 s. Equal. The idle connection is cut after
  2 s on all three.
- **With the check every second**: 3 s for the silent connection and the slow headers, 5 s for
  the slow body, 2 s for the idle connection, on all three. Equal.
- **A streamed answer nobody reads**: Leyyo cuts it after 2.5 s (`streamWriteStallMs: 2_000`),
  and a client that reads after all gets 0.8 MB of the 11.2 MB; both NestJS adapters still hold
  it after 20 s. **A whole answer nobody reads** is still held after 20 s on all three.
- **A socket timeout of 3 s** cuts both non-readers after 9 s on both NestJS adapters and the
  whole answer after 9.6 s on Leyyo, three times the value that was set, on all three; why is
  not looked into here. Leyyo's stream is cut by its own limit first, after 2.5 s. A client that
  was cut and reads after all gets 0.8 to 2.9 MB of the 11.2 MB.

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

| Step                                              | Leyyo                                                                                                                                                                                                                                                                                             | NestJS, Express                                                               | NestJS, Fastify                                                                      |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| the developer names no limit                      | the three limits are set and looked at every 15 s; a stream nobody reads is stopped after 60 s, a whole answer by the same limit (nvl-t919; the 60 s by its README, run with 2 s in nvl-t922)                                                                                                     | Node's limits apply; an answer nobody reads has no limit (nvl-t924, nvl-t927) | a slow body has no limit at all, `requestTimeout` is `0`; nothing says so (nvl-t929) |
| a limit below 30 s                                | kept: the check moves with the limit (nvl-t921)                                                                                                                                                                                                                                                   | taken without a word, acts at the next 30 s check (nvl-t926)                  | the same as Express (nvl-t931)                                                       |
| a client that reads nothing of a whole answer     | cut after `streamWriteStallMs` with one warning in a context of its request, with its method and path; the line has the correlation id its client got in the head of the answer, sent by the client or not (nvl-t922, finding 11)                                                                 | nothing stops it and nothing is logged (nvl-t927)                             | the same as Express (nvl-t932)                                                       |
| a slow client is cut                              | one warning for each; a slow body's line and its 408 carry the `Correlation-Id` the request sent, or one new id for both, and its method and path; without the headers there is no request, and line and 408 carry the id of the application's context, the same for every such client (nvl-t921) | no log line, at any level the application writes by default (nvl-t926)        | none (nvl-t931)                                                                      |
| a streamed answer is written                      | nothing printed (nvl-t922; a `MaxListenersExceededWarning` for every streamed answer until `@leyyo/server` 2.0.79, finding 9)                                                                                                                                                                     | nothing printed (read by hand, 2026-12-10)                                    | nothing printed (read by hand, 2026-12-10)                                           |
| a connection past `maxConnections`                | closed without a byte, a normal request too; one warning for the first, `connections past maxConnections were closed` with `dropped`, then at most one a minute by its README (nvl-t920; 21 closed, one line)                                                                                     | not run                                                                       | not run                                                                              |
| the whole catalog is answered, 11 MB in one piece | the event loop is held about 350 ms for each `GET /parts` (by hand, finding 12); a watch warns, `the event loop was held` with `heldMs` and the routes, once a piece takes 1 s (`SERVER_LOOP_HOLD_WARN_MS`), which a busy machine reaches (nvl-t919 reads the line)                               | held 20 to 27 ms (by hand); no watch, nothing is logged however long          | held at most 25 ms (by hand); no watch                                               |
| a socket timeout set by hand                      | it also cuts a request whose handler writes nothing for that long: a slow report, a long poll (Node.js documentation, not run)                                                                                                                                                                    | the same                                                                      | the same                                                                             |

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
- **Ahead, how long the whole catalog holds the event loop** (by hand, finding 12): 20 to 27 ms
  on Express and at most 25 ms on Fastify for one `GET /parts`, against about 350 ms on Leyyo;
  with six of them at once a normal request waits 0.13 s and 0.11 s against 2.2 s.
- **Equal, the measured times**: 90 s for slow headers and a silent connection on all three,
  330 s for a slow body on Leyyo and on Express, 30 s with the tightened limits alone and 3 s
  and 5 s with the check every second on all three.
- **Equal, 5000 slow connections**: all held on all three, no normal request failed, and the
  median of a normal request is the same with them as without, on every server.
- **Ahead, a normal request**: a median of 0.26 to 0.29 ms on Express and 0.20 to 0.23 ms on
  Fastify against Leyyo's 0.37 to 0.40 ms, before and with the slow connections; 0.1 to 0.2 ms.
- **Ahead, the size of the process**: 235 to 243 MB on Express and 227 to 254 MB on Fastify
  before any slow client, against Leyyo's 318 to 363 MB.
- **Ahead, a client that reads nothing of the whole answer**: 19.2 MB of RSS each on Express and
  22.7 MB on Fastify against Leyyo's 36.2 MB; with 20 of them 620 MB and 680 MB against 1086 MB.
- **Ahead, a client that reads nothing of the stream, while it is held**: 4.1 MB each on Express
  and 3.8 MB on Fastify against Leyyo's 4.3 MB.
- **Equal, a socket timeout of 3 s** acts after 9 s on both adapters and 9.6 s on Leyyo.

Where Leyyo is ahead: the three limits are named options with documented defaults, where NestJS
has none and its documentation no page for them; a limit below 30 s is kept, cut less than 6 s
past 2 s and 4 s in the test, where both adapters cut at Node's 30 s check, 20 s or more
(nvl-t921, nvl-t926, nvl-t931); the 408 is Leyyo's error shape and each cut is logged once, where
Express sends Node's bare 408 and neither adapter logs (nvl-t921, nvl-t926, nvl-t931); the cut
of a slow body is found by the `Correlation-Id` its request sent, in the 408 and in the log, with
its method and path (nvl-t921); a whole
answer nobody reads is cut after `streamWriteStallMs`, where both adapters hold it until a socket
timeout is set, and the line of the cut has the `Correlation-Id` its client got (nvl-t922,
nvl-t927, nvl-t932); the number of connections has an option,
`maxConnections`, where NestJS has a property set by hand, and the first connection it closes is
logged (nvl-t920); a held event loop is reported with its routes, where NestJS has no watch
(finding 12); a streamed answer nobody reads is stopped by
default, with a warning, after 60.4 s in the run, where both adapters still hold it after 150 s
(nvl-t922, nvl-t927, nvl-t932); against the Fastify adapter, a slow body has a limit by default,
330 s in the run against still open after 400 s (nvl-t919, nvl-t929); and a connection with slow
headers costs 8.4 kB of RSS against 10.2 kB and 9.6 kB, which is 6 to 9 MB over 5000
connections.

## Findings against Leyyo

1. **Fixed in `@leyyo/server` 2.0.79: a limit below 30 s is kept** (nvl-t921). The server looks
   a quarter of the smaller limit apart (500 ms for 2 s and 4 s, 15 s with the defaults), and
   `timeoutCheckMs` of `.http(...)` names another interval (nvl-t923). Was: limits of 2 s and
   4 s acted at the check Node.js runs every 30 s, and the interval had no option, only
   `connectionsCheckingInterval` by hand on `native`.
2. **Fixed in `@leyyo/server` 2.0.79: a client that reads nothing of a whole answer is cut**
   (nvl-t922): after `streamWriteStallMs` the socket is destroyed and one warning is logged
   ("an answer was cut, its client read nothing", with `status` and `bufferedBytes`). Was: the
   11 MB of `GET /parts` stayed in the process for as long as the client kept its connection,
   as on both NestJS adapters, until a socket timeout was set by hand.
3. **Fixed in `@leyyo/server` 2.0.79: the 408 is Leyyo's** (nvl-t921): the status line names
   `leyyo.http.RequestTooSlowError`, the body is the `ErrorResponse` with `params: { limitMs }`,
   and each cut is logged once as a warning with `limitMs` and `part`. Was: Node's bare
   `408 Request Timeout` without a body, and nothing logged. What was left of it is finding 10.
4. **Fixed in `@leyyo/server` 2.0.79 and 2.0.80: a limit on the number of connections**
   (nvl-t920): `maxConnections` of `.http(...)`, no limit by default (2.0.79), and a warning for
   the first connection it closes, "connections past maxConnections were closed" with
   `provider`, `maxConnections` and `dropped`, then at most one a minute (2.0.80; the test closes
   21 and reads one line). Was: no option, by hand on `native`; then, on 2.0.79, a connection
   past the limit was closed without a log line.
5. **A client that reads nothing of a whole answer costs more memory than on NestJS** (the
   command): 36.2 MB of RSS for each such client (35.8 to 36.6) against 19.2 MB on the Express
   adapter and 22.7 MB on the Fastify adapter, 1086 MB with 20 of them against 620 MB and
   680 MB. Leyyo holds three times the answer in buffers for each client, as the Fastify adapter
   does, where the Express adapter holds it once, and its JavaScript heap is 396 to 445 MB
   against 105 to 107 MB and 110 to 216 MB.
6. **The process is larger and a normal request slower than on NestJS** (the command): 318 to
   363 MB of RSS before any slow client against 227 to 254 MB, and a median of 0.37 to 0.40 ms
   for `GET /parts/top` on a new connection against 0.20 to 0.29 ms. The slow connections change
   neither.
7. **A socket timeout set by hand acts late** (the command): 3 s set on `native`, the whole
   answer cut after 9.6 s; both NestJS adapters cut after 9 s.
8. **Fixed in `@leyyo/server` 2.0.79: a stream read to its end logs no warning** (read by hand,
   2026-12-10: three whole reads of `GET /parts/feed`, no line at `warn`). Was: every count run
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
12. **The whole catalog holds the event loop about 350 ms on Leyyo, 20 to 27 ms on NestJS**
    (read by hand, 2026-12-10, each application from `dist/` with `monitorEventLoopDelay` of
    `node:perf_hooks` preloaded; the machine busy with other test runs, a load average of 28 to
    47 on 16 cores). One `GET /parts`, read to its end or not at all: the loop of Leyyo stood
    346 to 397 ms in one piece (12 answers; 404 and 410 ms for the first of a process), the
    Express adapter's 20 to 27 ms, the Fastify adapter's at most 25 ms; a `GET /parts/top` asked
    5 ms later waited as long. Six `GET /parts` at once: the `GET /parts/top` behind them waited
    2.1 to 2.2 s on Leyyo, 0.13 s on Express, 0.10 to 0.11 s on Fastify. A CPU profile of Leyyo
    puts most of the piece in the output check and the copy of the 100 000 parts (`@Output`),
    about 13 ms of it in writing the JSON; NestJS only calls `JSON.stringify`. Leyyo watches its
    loop and NestJS does not: at 1 s in one piece (`SERVER_LOOP_HOLD_WARN_MS`) it logs
    `leyyo.http.LoopWatch`, "the event loop was held", with `heldMs` and the routes. The runs
    above stayed below it and logged nothing; a run of the whole repository on the same day did
    log it once in nvl-t919 (`heldMs` 2201, routes `GET /parts/top` and `GET /parts`), and with
    `SERVER_LOOP_HOLD_WARN_MS=200` every `GET /parts` logs it (`heldMs` 262 to 351). So nvl-t919
    and nvl-t922 allow that one line when it names `GET /parts` and no other line at `warn`; a
    hold that does not name it fails them.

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
  so the three agree by construction; a connection opened at another moment meets the 30 s check
  earlier or later.
- The slowest request of a run is a single request, and other programs ran on the machine (see
  the method); the medians are the steadier figure.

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

The real run holds up to 5000 sockets on each side and, in the non-reader rows, about 1 GB in
the application. It needs a file descriptor limit above the number of connections
(`ulimit -n`); when the server or the command can open no more, the "held at once" column shows
fewer than asked. Nothing else should load the machine meanwhile.

The run of 2026-12-10 took 1626 s (27 minutes) on an Apple M3 Max (16 cores, 64 GB, macOS,
`darwin 24.2.0 arm64`), with the file descriptor limit of the shell raised to 65536
(`ulimit -n 65536`). The machine was not idle: other programs used about 2 to 3 of the 16 cores
throughout (a load average of about 7 at the start and about 4 at the end).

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
