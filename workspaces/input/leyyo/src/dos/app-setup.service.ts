import { config, Injectable, OnBootstrap } from '@leyyo/core';
import { NodeHttpProvider } from '@leyyo/server-node';
import { ShopConfig } from './shop.config.ts';

/**
 * Attaches the HTTP server on 127.0.0.1 and `PORT`: with every default of `@leyyo/server`,
 * or with the body limit of `SHOP_BODY_LIMIT_BYTES` when the run sets one.
 */
@Injectable()
export class DosAppSetup {
  /** Attaches the server of `node:http`. */
  @OnBootstrap()
  attach(): void {
    const { bodyLimitBytes } = config.get(ShopConfig);
    NodeHttpProvider.create()
      .http({
        host: '127.0.0.1',
        ...(bodyLimitBytes > 0 ? { bodyLimitBytes } : {}),
      })
      .attach();
  }
}
