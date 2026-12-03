import { Injectable, OnBootstrap } from '@leyyo/core';
import { WsLibProvider } from '@leyyo/websocket-ws';
import { ShopAppSetup } from '../shop/app-setup.service.ts';

/** Attaches the WebSocket server at `/ws` of the HTTP server, once that is attached. */
@Injectable()
export class WsSetup {
  /** Attaches the server of the `ws` library. */
  @OnBootstrap({ after: [ShopAppSetup] })
  attach(): void {
    WsLibProvider.create().ws({ path: '/ws' }).attach();
  }
}
