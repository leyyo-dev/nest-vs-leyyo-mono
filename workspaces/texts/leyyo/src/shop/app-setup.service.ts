import { config, Injectable, OnBootstrap, pipeline, registry } from '@leyyo/core';
import { CallerLanguage } from '@leyyo/caller-language';
import { NodeHttpProvider } from '@leyyo/server-node';
import { PrjConfig } from './prj.config.ts';

/**
 * Attaches the HTTP server on `PRJ_HOST` and `PRJ_PORT` and gives every call the language of its
 * `Accept-Language`, as the README of `@leyyo/caller-language` tells.
 */
@Injectable()
export class ShopAppSetup {
  /** Attaches the server of `node:http` and the language of the caller. */
  @OnBootstrap()
  attach(): void {
    const prj = config.get(PrjConfig);
    pipeline.use(registry.get(CallerLanguage));
    NodeHttpProvider.create().http({ port: prj.port, host: prj.host }).attach();
  }
}
