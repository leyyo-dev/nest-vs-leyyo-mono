import { Injectable, OnBootstrap } from '@leyyo/core';
import { NodeHttpProvider } from '@leyyo/server-node';

/**
 * Attaches the HTTP server on 127.0.0.1 and `PORT` once the config is loaded, with every
 * default of `@leyyo/server`. The routes have no context path, so the Nest application of the
 * topic answers the same addresses.
 */
@Injectable()
export class ShopAppSetup {
  /** Attaches the server of `node:http`. */
  @OnBootstrap()
  attach(): void {
    NodeHttpProvider.create().http({ host: '127.0.0.1' }).attach();
  }
}
