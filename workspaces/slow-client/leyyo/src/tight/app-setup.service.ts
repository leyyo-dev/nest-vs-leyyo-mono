import { config, Inject, Injectable, OnBootstrap } from '@leyyo/core';
import { NodeHttpProvider } from '@leyyo/server-node';
import { PrjConfig } from '../shop/prj.config.ts';
import { ServerDesk } from '../shop/server-desk.ts';

/** How long a connection may stand without a byte in either direction, set by hand on Node's server. */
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
   * check (`timeoutCheckMs`; a quarter of the smallest limit without it). What Leyyo has no option
   * for is set by hand on `native` before it listens: the socket timeout of `node:http`.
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
        ...(process.env['SHOP_FAST_CHECK'] === 'on' ? { timeoutCheckMs: CHECK_INTERVAL_MS } : {}),
      })
      .attach();
    if (process.env['SHOP_SOCKET_IDLE'] === 'on') {
      provider.native.setTimeout(SOCKET_IDLE_MS);
    }
    this._desk.server = provider.native;
  }
}
