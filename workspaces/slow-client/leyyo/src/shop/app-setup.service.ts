import { config, Inject, Injectable, OnBootstrap } from '@leyyo/core';
import { NodeHttpProvider } from '@leyyo/server-node';
import { PrjConfig } from './prj.config.ts';
import { ServerDesk } from './server-desk.ts';

/** The most connections the server holds at once, when the suite asks for a limit. */
const MAX_CONNECTIONS = 100;

/** Attaches the HTTP server on `PRJ_HOST` and `PRJ_PORT` once the config is loaded. */
@Injectable()
export class ShopAppSetup {
  @Inject(ServerDesk)
  private accessor _desk!: ServerDesk;

  /**
   * Attaches the server of `node:http` with the timeouts Leyyo gives it; when the suite asks for
   * it, with a limit on its connections (`maxConnections`), which it does not have by default.
   */
  @OnBootstrap()
  attach(): void {
    const prj = config.get(PrjConfig);
    const provider = NodeHttpProvider.create()
      .http({
        port: prj.port,
        host: prj.host,
        ...(process.env['SHOP_MAX_CONNECTIONS'] === 'on'
          ? { maxConnections: MAX_CONNECTIONS }
          : {}),
      })
      .attach();
    this._desk.server = provider.native;
  }
}
