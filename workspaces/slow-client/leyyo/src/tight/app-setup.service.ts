import { Inject, Injectable, OnBootstrap } from '@leyyo/core';
import { NodeHttpProvider } from '@leyyo/server-node';
import { ServerDesk } from '../shop/server-desk.ts';

/** How long a connection may stand without a byte in either direction (`socketTimeoutMs`). */
const SOCKET_IDLE_MS = 3_000;
/** How often the server looks for requests past their time limits, when the suite names it. */
const CHECK_INTERVAL_MS = 1_000;

/** Attaches the HTTP server with every time limit of a slow client tightened to a few seconds. */
@Injectable()
export class TightAppSetup {
  @Inject(ServerDesk)
  private accessor _desk!: ServerDesk;

  /**
   * The options of `.http(...)`: the limits and, when the suite asks for it, the interval of their
   * check (`timeoutCheckMs`; a quarter of the smallest limit without it) and the socket timeout
   * (`socketTimeoutMs`, since `@leyyo/server` 2.0.164; it was set by hand on `native` before).
   */
  @OnBootstrap()
  attach(): void {
    const provider = NodeHttpProvider.create()
      .http({
        host: '127.0.0.1',
        headersTimeoutMs: 2_000,
        requestTimeoutMs: 4_000,
        keepAliveTimeoutMs: 1_000,
        streamWriteStallMs: 2_000,
        ...(process.env['SHOP_FAST_CHECK'] === 'on' ? { timeoutCheckMs: CHECK_INTERVAL_MS } : {}),
        ...(process.env['SHOP_SOCKET_IDLE'] === 'on' ? { socketTimeoutMs: SOCKET_IDLE_MS } : {}),
      })
      .attach();
    this._desk.server = provider.native;
  }
}
