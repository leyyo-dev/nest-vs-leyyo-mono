import type { Server } from 'node:http';
import { config, Inject, Injectable, OnBootstrap } from '@leyyo/core';
import { NodeHttpProvider } from '@leyyo/server-node';
import { PrjConfig } from '../shop/prj.config.ts';
import { ServerDesk } from '../shop/server-desk.ts';

/** How long a connection may stand without a byte in either direction, set by hand on Node's server. */
const SOCKET_IDLE_MS = 3_000;
/** How often Node.js looks for requests past their time limits, instead of every 30 seconds. */
const CHECK_INTERVAL_MS = 1_000;

/** Attaches the HTTP server with every time limit of a slow client tightened to a few seconds. */
@Injectable()
export class TightAppSetup {
  @Inject(ServerDesk)
  private accessor _desk!: ServerDesk;

  /**
   * The options of `.http(...)`; then, when the suite asks for them, what Leyyo has no option
   * for, by hand on `native` before it listens: the socket timeout of `node:http`, and the
   * interval of its check, a property Node.js documents only as an option of `createServer`.
   */
  @OnBootstrap()
  attach(): void {
    const prj = config.get(PrjConfig);
    const provider = NodeHttpProvider.create()
      .http({
        port: prj.port,
        host: prj.host,
        headersTimeoutMs: 2_000,
        requestTimeoutMs: 4_000,
        keepAliveTimeoutMs: 1_000,
        streamWriteStallMs: 2_000,
      })
      .attach();
    if (process.env['SHOP_SOCKET_IDLE'] === 'on') {
      provider.native.setTimeout(SOCKET_IDLE_MS);
    }
    if (process.env['SHOP_FAST_CHECK'] === 'on') {
      (
        provider.native as Server & { connectionsCheckingInterval: number }
      ).connectionsCheckingInterval = CHECK_INTERVAL_MS;
    }
    this._desk.server = provider.native;
  }
}
