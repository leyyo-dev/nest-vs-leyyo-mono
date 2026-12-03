import { config, Injectable, OnBootstrap } from '@leyyo/core';
import { NodeHttpProvider } from '@leyyo/server-node';
import { ShopConfig } from './shop.config.ts';

/**
 * Attaches the HTTP server on `SHOP_HOST` and `SHOP_PORT` once the config is loaded. The routes
 * have no context path, so the Nest applications of the topic answer the same addresses.
 */
@Injectable()
export class ShopAppSetup {
  /** Attaches the server of `node:http`. */
  @OnBootstrap()
  attach(): void {
    const shop = config.get(ShopConfig);
    NodeHttpProvider.create().http({ port: shop.port, host: shop.host }).attach();
  }
}
