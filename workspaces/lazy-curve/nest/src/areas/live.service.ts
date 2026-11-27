import { Injectable } from '@nestjs/common';
import { WebSocketServer } from 'ws';

/** The live map of the bikes, over WebSocket with ws; the server is made without a port. */
@Injectable()
export class LiveService {
  private readonly _server = new WebSocketServer({ noServer: true });

  /** The number of viewers of the map. */
  viewers(): string {
    return `${String(this._server.clients.size)} viewers`;
  }
}
