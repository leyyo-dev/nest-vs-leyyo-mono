import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { IncomingMessage } from 'node:http';
import type { Server } from 'ws';
import { subOf } from './token.guard.ts';

/**
 * The live news with the check on connect that the `ws` adapter documents: `verifyClient` in the
 * `@WebSocketGateway()` options (`OnGatewayConnection` of `@nestjs/websockets` names it for a
 * client that must be refused before any of its messages). `ws` answers an upgrade request
 * without a known token with 401, so such a client never connects.
 */
@WebSocketGateway({
  path: '/ws-verified',
  verifyClient: ({ req }: { req: IncomingMessage }): boolean =>
    subOf(req.headers.authorization) !== undefined,
})
export class VerifiedNewsGateway {
  @WebSocketServer() private readonly _server!: Server;

  /** Sends a piece of news to every connected client. */
  broadcast(text: string): void {
    for (const client of this._server.clients) {
      client.send(JSON.stringify({ event: 'news', data: { text } }));
    }
  }
}
