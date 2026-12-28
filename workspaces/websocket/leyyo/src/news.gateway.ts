import { NoInput, Output, type HandlerContext, Fqn } from '@leyyo/core';
import { Authenticate } from '@leyyo/security';
import { OnAuthenticate, OnMessage, WS_CONNECTION, WsController } from '@leyyo/websocket';
import { FQN } from './leyyo/namespace.ts';

/**
 * The live news of the web shop over WebSocket. The documented Leyyo way: the client sends its
 * token in the `auth` message, and the server (`isAuthRequired`) closes a client that has not
 * authenticated in time and sends nothing to it before.
 */
@Fqn(FQN.of('NewsGateway'))
@WsController()
export class NewsGateway {
  /** Checks the token of the `auth` message and lets the client in to the news. */
  @OnAuthenticate()
  @Authenticate()
  @NoInput()
  authenticated(_input: undefined, ctx: HandlerContext): void {
    ctx.get(WS_CONNECTION).join('news');
  }

  /** The client asks for the orders as they come: it joins the room the feed sends to. */
  @OnMessage('orders.feed')
  @Authenticate()
  @NoInput()
  @Output('boolean')
  feed(_input: undefined, ctx: HandlerContext): boolean {
    ctx.get(WS_CONNECTION).join('orders');
    return true;
  }
}
