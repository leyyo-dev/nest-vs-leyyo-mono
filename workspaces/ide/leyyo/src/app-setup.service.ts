import { config, Injectable, OnBootstrap } from '@leyyo/core';
import { OpenApiProvider } from '@leyyo/doc-openapi';
import { NodeHttpProvider } from '@leyyo/server-node';
import { PrjConfig } from './prj.config.ts';

/** Attaches the HTTP server on `PRJ_HOST` and `PRJ_PORT` and the OpenAPI document. */
@Injectable()
export class ShopAppSetup {
  /** The server of `node:http`; the document is served at `/infra/openapi.json`. */
  @OnBootstrap()
  attach(): void {
    const prj = config.get(PrjConfig);
    NodeHttpProvider.create().http({ port: prj.port, host: prj.host }).attach();
    OpenApiProvider.create().openapi({}).attach();
  }
}
