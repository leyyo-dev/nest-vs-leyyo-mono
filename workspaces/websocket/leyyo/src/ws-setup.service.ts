import { Injectable, OnBootstrap } from '@leyyo/core';
import { WsLibProvider } from '@leyyo/websocket-ws';
import { ShopAppSetup } from './app-setup.service.ts';

/**
 * Attaches the WebSocket server at `/ws` of the HTTP server, once that is attached. A client must
 * authenticate within 1 s through the `auth` message, or it is closed (1008 by default).
 */
@Injectable()
export class WsSetup {
  /** Attaches the server of the `ws` library. */
  @OnBootstrap({ after: [ShopAppSetup] })
  attach(): void {
    WsLibProvider.create().ws({ path: '/ws', isAuthRequired: true, authTimeoutMs: 1_000 }).attach();
  }
}
