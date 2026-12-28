import { Fqn, Injectable } from '@leyyo/core';
import { WebSocketServer } from 'ws';
import { FQN } from '../leyyo/namespace.ts';

/** The live map of the bikes, over WebSocket with ws; the server is made without a port. */
@Fqn(FQN)
@Injectable()
export class LiveService {
  private readonly _server = new WebSocketServer({ noServer: true });

  /** The number of viewers of the map. */
  viewers(): string {
    return `${String(this._server.clients.size)} viewers`;
  }
}
