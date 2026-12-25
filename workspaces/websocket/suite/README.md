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
░██ ░███████ ░██    ░██░██    ░██ ░███████
░██░██    ░██░██    ░██░██    ░██░██    ░██
░██░█████████░██    ░██░██    ░██░██    ░██
░██░██       ░██   ░███░██   ░███░██    ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████
                    ░██       ░██
              ░███████  ░███████

                           ░██                                     ░██                  ░██
                           ░██                                     ░██                  ░██
░██    ░██    ░██ ░███████ ░████████  ░███████  ░███████  ░███████ ░██    ░██░███████░████████
░██    ░██    ░██░██    ░██░██    ░██░██       ░██    ░██░██    ░██░██   ░██░██    ░██  ░██
 ░██  ░████  ░██ ░█████████░██    ░██ ░███████ ░██    ░██░██       ░███████ ░█████████  ░██
  ░██░██ ░██░██  ░██       ░███   ░██       ░██░██    ░██░██    ░██░██   ░██░██         ░██
   ░███   ░███    ░███████ ░██░█████  ░███████  ░███████  ░███████ ░██    ░██░███████    ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 websocket

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-websocket

WebSocket, NestJS next to Leyyo: A21: authentication on connect; A29: the listeners a closed
client leaves behind (20 clients on a feed of an order source, closed and dropped).

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each from its build in a process of its own on a free port, and send both the same requests.

```sh
npm test -w @leyyo/nest-vs-leyyo-websocket
```

It needs no container.

The table of what each framework answers is in the README of the repository.

## A21: the rows of a client without a token

| Row                                                     | A client without a token                                                          | Test        |
| ------------------------------------------------------- | --------------------------------------------------------------------------------- | ----------- |
| Leyyo, the `auth` message (required by default)         | connects, receives nothing, closed with 1008 `authentication timeout` after 1 s   | samples-t14 |
| `nest-verifyClient`, as documented (scores)             | its upgrade request is answered 401: it never connects and receives nothing       | nvl-t1096   |
| NestJS, first written: `@UseGuards` on the gateway only | stays connected and receives the broadcast; only its guarded messages are refused | samples-t14 |

The first NestJS row reads the header in `handleConnection` and leaves the check to a guard,
which runs for messages, not for the connection (nest#882). That is not what NestJS documents
for a client that must be refused: `OnGatewayConnection` of `@nestjs/websockets` 12.7.6
(`interfaces/hooks/on-gateway-connection.interface.d.ts:5-10`) names connection-level checks,
with `WsAdapter` a `verifyClient` function in the `@WebSocketGateway()` options, and the adapter
waits for it and refuses the client when it throws (`@nestjs/platform-ws`,
`adapters/ws-adapter.js:203-240`). With it (`nest/src/verified-news.gateway.ts`, one option of
3 lines) **NestJS is ahead here**: the client is refused before it has a socket, where Leyyo lets
it connect and closes it after its second to sign in (receiving nothing in between). The first
row stays only as the trap of the guard that does not cover the connection.

Since `@leyyo/websocket` 2.0.57 (nvl-1075) the Leyyo row needs no option for this: a server with an
`@OnAuthenticate` handler requires authentication by default, with a deadline of 10 s; the app here
states only `authTimeoutMs: 1_000`, so the suite does not wait 10 s. Before, a forgotten
`isAuthRequired` served every message and broadcast to a client that never signed in. The verdict
above is unchanged: NestJS still refuses at the upgrade.

What the rows do not settle: a browser's `WebSocket` sends no `Authorization` header, so a
`verifyClient` there reads a cookie or a query parameter (a token in the address lands in access
logs); Leyyo's `auth` message works the same from a browser.
