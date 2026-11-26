import { NoInput, type HandlerContext } from '@leyyo/core';
import { Authenticate } from '@leyyo/security';
import { OnAuthenticate, WS_CONNECTION, WsController } from '@leyyo/websocket';

/**
 * The live news of the web shop over WebSocket. The documented Leyyo way: the client sends its
 * token in the `auth` message, and the server (`isAuthRequired`) closes a client that has not
 * authenticated in time and sends nothing to it before.
 */
@WsController()
export class NewsGateway {
  /** Checks the token of the `auth` message and lets the client in to the news. */
  @OnAuthenticate()
  @Authenticate()
  @NoInput()
  authenticated(_input: undefined, ctx: HandlerContext): void {
    ctx.get(WS_CONNECTION).join('news');
  }
}
