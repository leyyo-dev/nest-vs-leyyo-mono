import { Injectable, OnBootstrap, pipeline, registry } from '@leyyo/core';
import { CallerLanguage } from '@leyyo/caller-language';
import { NodeHttpProvider } from '@leyyo/server-node';

/**
 * Attaches the HTTP server on 127.0.0.1 and `PORT` and gives every call the language of its
 * `Accept-Language`, as the README of `@leyyo/caller-language` tells.
 */
@Injectable()
export class ShopAppSetup {
  /** Attaches the server of `node:http` and the language of the caller. */
  @OnBootstrap()
  attach(): void {
    pipeline.use(registry.get(CallerLanguage));
    NodeHttpProvider.create().http({ host: '127.0.0.1' }).attach();
  }
}
