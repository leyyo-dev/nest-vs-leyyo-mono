import { config, Injectable, OnBootstrap } from '@leyyo/core';
import { NodeHttpProvider } from '@leyyo/server-node';
import { PrjConfig } from './prj.config.ts';

/** Attaches the HTTP server on `PRJ_HOST` and `PRJ_PORT` once the config is loaded. */
@Injectable()
export class ShopAppSetup {
  /** Attaches the server of `node:http`. */
  @OnBootstrap()
  attach(): void {
    const prj = config.get(PrjConfig);
    NodeHttpProvider.create().http({ port: prj.port, host: prj.host }).attach();
  }
}
