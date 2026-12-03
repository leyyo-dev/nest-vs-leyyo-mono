import { config, Injectable, OnBootstrap } from '@leyyo/core';
import { NodeHttpProvider } from '@leyyo/server-node';
import { PrjConfig } from '../shop/prj.config.ts';
import { ShopConfig } from './shop.config.ts';

/**
 * Attaches the HTTP server on `PRJ_HOST` and `PRJ_PORT`: with every default of `@leyyo/server`,
 * or with the body limit of `SHOP_BODY_LIMIT_BYTES` when the run sets one.
 */
@Injectable()
export class DosAppSetup {
  /** Attaches the server of `node:http`. */
  @OnBootstrap()
  attach(): void {
    const prj = config.get(PrjConfig);
    const { bodyLimitBytes } = config.get(ShopConfig);
    NodeHttpProvider.create()
      .http({
        port: prj.port,
        host: prj.host,
        ...(bodyLimitBytes > 0 ? { bodyLimitBytes } : {}),
      })
      .attach();
  }
}
