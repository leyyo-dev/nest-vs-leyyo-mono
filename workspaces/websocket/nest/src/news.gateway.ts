import { UseGuards } from '@nestjs/common';
import {
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  type OnGatewayConnection,
  type WsResponse,
} from '@nestjs/websockets';
import type { IncomingMessage } from 'node:http';
import type { Server, WebSocket } from 'ws';
import { TokenGuard, type TokenClient } from './token.guard.ts';

/**
 * The live news of the web shop over WebSocket, guarded as the documentation guards a gateway:
 * `@UseGuards(TokenGuard)` on the class (nest#882: guards run for messages, not for the
 * connection).
 */
@WebSocketGateway({ path: '/ws' })
@UseGuards(TokenGuard)
export class NewsGateway implements OnGatewayConnection {
  @WebSocketServer() private readonly _server!: Server;

  /** Keeps the `Authorization` header of the upgrade request on the client, for the guard. */
  handleConnection(client: WebSocket & TokenClient, request: IncomingMessage): void {
    client.authorization = request.headers.authorization;
  }

  /** A guarded message: the client asks to watch the orders. */
  @SubscribeMessage('orders.watch')
  watch(): WsResponse<boolean> {
    return { event: 'orders.watch', data: true };
  }

  /** Sends a piece of news to every connected client. */
  broadcast(text: string): void {
    for (const client of this._server.clients) {
      client.send(JSON.stringify({ event: 'news', data: { text } }));
    }
  }
}
