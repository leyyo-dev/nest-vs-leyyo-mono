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
node workspaces/slow-client/commands/measure.cjs             # the times and the memory, about 40 minutes
node workspaces/slow-client/commands/measure.cjs --quick     # the same steps in about 4 minutes, to see it work
```

It needs no container and writes no file but its result. Three servers are compared: Leyyo on
`@leyyo/server-node`, NestJS on the Express adapter (its default), and NestJS on the Fastify
adapter as the community row.

Tested (2026-12-04): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/core`, `@nestjs/common`,
`@nestjs/platform-express` (Express 5.3.0) and `@nestjs/platform-fastify` (Fastify 5.12.8)
12.6.3, class-validator 0.15.1, class-transformer 0.5.1; `@leyyo/core` 2.0.167, `@leyyo/server`
2.0.77 on `@leyyo/server-node` 2.0.22, `@leyyo/common-http` 2.0.67, `@leyyo/security` 2.0.31.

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

| Limit of `node:http`                          | Leyyo (nvl-t919)            | NestJS, Express (nvl-t924) | NestJS, Fastify (nvl-t929) |
| --------------------------------------------- | --------------------------- | -------------------------- | -------------------------- |
| `headersTimeout`, the headers of a request    | 60 s, set by Leyyo          | 60 s, Node's default       | 60 s, Node's default       |
| `requestTimeout`, the whole request           | 300 s, set by Leyyo         | 300 s, Node's default      | **none**: Fastify sets `0` |
| `keepAliveTimeout`, an idle connection        | 72 s, set by Leyyo          | 5 s, Node's default        | 72 s, set by Fastify       |
| `timeout`, a socket without a byte either way | none                        | none                       | none                       |
| the check of the first two                    | every 30 s, Node's default  | every 30 s                 | every 30 s                 |
| `maxConnections`                              | none                        | none                       | none                       |
| a streamed answer nobody reads                | 60 s (`streamWriteStallMs`) | no limit                   | no limit                   |

Leyyo's three values are options of `.http(...)` with defaults of their own
(`headersTimeoutMs`, `requestTimeoutMs`, `keepAliveTimeoutMs`), the same on its Express and
Fastify providers by its README (not run here). NestJS sets none and has no option for them:
the Express adapter runs with what Node.js gives a new server, the Fastify adapter with what
Fastify gives it. Two of Node's values are the same number as Leyyo's; the idle connection
differs (5 s against 72 s), and Fastify turns the limit of the whole request off.

## How long a slow connection is kept, with the defaults

What the suite asserts, without the clock: after 8 s every slow client is still held on all
three, and a normal request is answered meanwhile; only the idle connection of the Express
adapter is closed by then (nvl-t919, nvl-t924, nvl-t929). The times, from the command:

Not measured yet: `node workspaces/slow-client/commands/measure.cjs` has not run alone on the machine; the numbers come with that run. <!-- RESULTS-PENDING -->

## How many connections a process holds, and what they cost

What the suite asserts: 300 connections that send their headers slowly are all held at once on
each of the three, the server counts 300, a normal request is answered meanwhile, nothing is
logged at `warn` or above, and the count is back at 0 once the clients leave (nvl-t920, nvl-t925,
nvl-t930). No server refuses a connection: none has a `maxConnections`. The numbers for 5000
connections and for 20 clients that do not read, from the command:

Not measured yet: `node workspaces/slow-client/commands/measure.cjs` has not run alone on the machine; the numbers come with that run. <!-- RESULTS-PENDING -->

## Tightening it

Limits of 2 s for the headers, 4 s for the whole request and 1 s for an idle connection.

| Step                                     | Leyyo                                                                                                                                                                                                                        | NestJS, Express                                                                                                        | NestJS, Fastify                                                                                                   |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| the three limits                         | three options of `.http(...)`: `headersTimeoutMs`, `requestTimeoutMs`, `keepAliveTimeoutMs`                                                                                                                                  | no option: three assignments by hand on `app.getHttpServer()` (`headersTimeout`, `requestTimeout`, `keepAliveTimeout`) | two options of `new FastifyAdapter(...)`, `requestTimeout` and `keepAliveTimeout`, and `http: { headersTimeout }` |
| the idle connection                      | closed after its 1 s (nvl-t921)                                                                                                                                                                                              | the same (nvl-t926)                                                                                                    | the same (nvl-t931)                                                                                               |
| silent, slow headers, slow body          | **not cut after 2 s or 4 s**: cut at the next check of Node.js, which runs every 30 s; 20 s or more in the test (nvl-t921)                                                                                                   | the same (nvl-t926)                                                                                                    | the same (nvl-t931)                                                                                               |
| what the client gets                     | `HTTP/1.1 408 Request Timeout`, `Connection: close`, no body: Node's own answer, not Leyyo's error body (nvl-t921)                                                                                                           | the same answer of Node.js (nvl-t926)                                                                                  | 408 with `{"error":"Request Timeout","message":"Client Timeout","statusCode":408}` (nvl-t931)                     |
| what is logged for a cut                 | nothing at `warn` or above (nvl-t921)                                                                                                                                                                                        | nothing (nvl-t926)                                                                                                     | nothing (nvl-t931)                                                                                                |
| the check every second                   | no option: `connectionsCheckingInterval` set by hand on `native` before it listens, a property Node.js documents only as an option of `createServer` and its types do not have; then the cuts come within seconds (nvl-t923) | no option: the same property by hand on `getHttpServer()`, since NestJS calls `createServer` itself (nvl-t928)         | `http: { connectionsCheckingInterval: 1_000 }`, an option Fastify passes to `createServer` (nvl-t933)             |
| a streamed answer nobody reads           | `streamWriteStallMs: 2_000` in `.http(...)` (or `SERVER_STREAM_WRITE_STALL_MS`): the stream is stopped, the socket destroyed, one warning logged, `a stream was stopped, its client read nothing` (nvl-t922)                 | no such limit: still held after 12 s (nvl-t927)                                                                        | no such limit: still held after 12 s (nvl-t932)                                                                   |
| a whole answer of 11 MB nobody reads     | no limit reaches it: still held after 10 s with all four limits at 4 s or less (nvl-t922)                                                                                                                                    | the same: still held after 12 s (nvl-t927)                                                                             | the same (nvl-t932)                                                                                               |
| a socket timeout of 3 s for both readers | no option: `provider.native.setTimeout(3_000)` by hand; the connection is cut and the client gets less than the whole answer (nvl-t922)                                                                                      | no option: `server.setTimeout(3_000)` by hand; both readers cut (nvl-t927)                                             | `connectionTimeout: 3_000`, an option of Fastify; both readers cut (nvl-t932)                                     |
| a limit on the number of connections     | no option; `native.maxConnections` by hand (not run)                                                                                                                                                                         | no option; `getHttpServer().maxConnections` by hand (not run)                                                          | no option of Fastify; the same by hand (not run)                                                                  |

The times of the tightened limits, from the command:

Not measured yet: `node workspaces/slow-client/commands/measure.cjs` has not run alone on the machine; the numbers come with that run. <!-- RESULTS-PENDING -->

Lines without blanks and comments. The three limits: Leyyo 3 lines inside the `.http({ ... })`
call it has anyway (4 with `streamWriteStallMs`); NestJS on Express 4 lines (the server, cast
to `Server`, and three assignments); NestJS on Fastify 3 lines in the options of the adapter.
The check every second: 2 lines with a cast on Leyyo (`leyyo/src/tight/app-setup.service.ts`),
1 line and the cast on Express (`nest/src/tight.main.ts`), 1 line on Fastify
(`nest/src/tight-fastify.main.ts`). The socket timeout: 1 line on each. The whole applications:
Leyyo 262 lines in 15 files (the catalog 63, the orders 37, the shop setup 38, the tightened
setup 35, two entries 14, the probe of the suite 75), NestJS 170 lines in 11 files (the catalog
45, the orders 21, the module 10, four entries 49, the probe 45).

## What is checked, and what breaks silently

| Step                                          | Leyyo                                                                                                                          | NestJS, Express                                                              | NestJS, Fastify                                                                      |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| the developer names no limit                  | the three limits are set, and a stream nobody reads is stopped after 60 s (nvl-t919)                                           | Node's limits apply; a stream nobody reads has no limit (nvl-t924, nvl-t927) | a slow body has no limit at all, `requestTimeout` is `0`; nothing says so (nvl-t929) |
| a limit below 30 s                            | taken without a word, acts at the next 30 s check (nvl-t921)                                                                   | the same (nvl-t926)                                                          | the same (nvl-t931)                                                                  |
| a client that reads nothing of a whole answer | nothing stops it and nothing is logged (nvl-t922)                                                                              | the same (nvl-t927)                                                          | the same (nvl-t932)                                                                  |
| a slow client is cut                          | no log line, at any level the application writes by default (nvl-t921)                                                         | none (nvl-t926)                                                              | none (nvl-t931)                                                                      |
| a socket timeout set by hand                  | it also cuts a request whose handler writes nothing for that long: a slow report, a long poll (Node.js documentation, not run) | the same                                                                     | the same                                                                             |

## Where NestJS is ahead or equal

- **Equal, slow headers and a silent connection**: all three run on `headersTimeout` 60 s of
  Node.js and its 30 s check (nvl-t919, nvl-t924, nvl-t929); Leyyo sets the same number Node.js
  has.
- **Equal on Express, a slow body**: 300 s on both (nvl-t919, nvl-t924).
- **Ahead on Express, the idle connection**: 5 s against Leyyo's 72 s, so an idle client holds
  its connection a fourteenth of the time (nvl-t924, nvl-t919). Leyyo's 72 s are meant for a load
  balancer in front (its README); that side is not measured here.
- **Equal, how many are held**: no limit on any of the three, 300 held at once and normal
  requests answered (nvl-t920, nvl-t925, nvl-t930).
- **Equal, a tightened limit acts at the 30 s check** (nvl-t921, nvl-t926, nvl-t931), and
  **equal on Express, the check interval is a property set by hand** (nvl-t923, nvl-t928).
- **Ahead on Fastify, the check interval and the socket timeout are options**:
  `http: { connectionsCheckingInterval }` and `connectionTimeout` (nvl-t933, nvl-t932), where
  Leyyo and the Express adapter take both by hand on the server (nvl-t923, nvl-t922, nvl-t928,
  nvl-t927).
- **Ahead on Fastify, the 408 has a JSON body** (nvl-t931); Leyyo and Express send Node's bare
  408 (nvl-t921, nvl-t926).
- **Equal, a whole answer nobody reads** is held without a limit on all three (nvl-t922,
  nvl-t927, nvl-t932).
- The times and the memory per connection: see the tables of the command above.

Where Leyyo is ahead: the three limits are named options with documented defaults, where NestJS
has none and its documentation no page for them; a streamed answer nobody reads is stopped by
default, with a warning, where both adapters hold it without a limit (nvl-t922, nvl-t927,
nvl-t932); and against the Fastify adapter, a slow body has a limit by default (nvl-t919,
nvl-t929).

## Findings against Leyyo

1. **A limit below 30 s is not kept** (nvl-t921). `.http({ headersTimeoutMs: 2_000,
requestTimeoutMs: 4_000 })` is taken, the server reports those values, and slow headers, a
   slow body and a silent connection are cut 20 s or more later (29.9 s by hand), at the check
   Node.js runs every 30 s. The README of `@leyyo/server` says of `requestTimeoutMs` "Past it
   the connection is answered with 408 and closed". With the defaults the same check makes 60 s
   into 60 to 90 s (the command measures it). `.http(...)` and `.node(...)` have no option for
   the interval; `connectionsCheckingInterval` set by hand on `native` works (nvl-t923) but is
   not in Node's types.
2. **A client that reads nothing of a whole answer is held without a limit** (nvl-t922): the
   11 MB of `GET /parts` stay in the process for as long as the client keeps its connection.
   `streamWriteStallMs` covers streamed answers only, and no option sets a socket timeout; the
   README's sentence that a slowloris client "cannot hold a connection" holds for a client that
   sends slowly, not for one that does not read.
3. **The 408 is Node's, not Leyyo's** (nvl-t921): `HTTP/1.1 408 Request Timeout`,
   `Connection: close` and no body, where every other error of the server answers its
   `ErrorResponse`; and nothing is logged for the cut.
4. **No limit on the number of connections** (nvl-t920): equal to NestJS, by hand on `native`.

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

## Method of the command

`commands/measure.cjs` builds the shared workspace and both applications, then takes the three
servers one after another, never two at once, each started from `dist/` with
`NODE_ENV=production` and the logging each framework has by default. For each: (1) the limits
read from the server; three connections of each of the four sending kinds at once, watched for
400 s, and meanwhile three stream non-readers and then three buffered non-readers for 150 s
each; (2) the tightened entry, one connection of each kind, with the limits alone (45 s), with
the check every second (20 s), and the two non-readers without and with the socket timeout; (3)
the count rows, each run on a fresh process after both catalog routes were read once: RSS
before, 5000 slow-header or silent connections (20 non-readers), RSS with them, and 100 normal
requests one after another before and meanwhile, three runs per row, the median and the lowest
and highest. The connections of a row are opened in waves of 50, each wave after the server
counts the ones before it, so the listen queue of the kernel (128 on macOS) never resets one
before the application accepted it. It writes `results/slow-client-<date>.json` (Node.js, platform, CPU, package
versions, parameters, every run; no host or user name) and prints the tables above.

The real run takes about 40 minutes and holds up to 5000 sockets on each side and, in the
non-reader rows, about 1 GB in the application. It needs a file descriptor limit above the
number of connections (`ulimit -n`); when the server or the command can open no more, the "held
at once" column shows fewer than asked. Nothing else should load the machine meanwhile.

## Not measured

- More than 5000 connections and the point where a process runs out of file descriptors or
  memory; `maxConnections`.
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
