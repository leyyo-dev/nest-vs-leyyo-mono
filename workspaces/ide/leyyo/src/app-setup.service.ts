import { Injectable, OnBootstrap } from '@leyyo/core';
import { OpenApiProvider } from '@leyyo/doc-openapi';
import { NodeHttpProvider } from '@leyyo/server-node';

/** Attaches the HTTP server on 127.0.0.1 and `PORT` and the OpenAPI document. */
@Injectable()
export class ShopAppSetup {
  /** The server of `node:http`; the document is served at `/infra/openapi.json`. */
  @OnBootstrap()
  attach(): void {
    NodeHttpProvider.create().http({ host: '127.0.0.1' }).attach();
    OpenApiProvider.create().openapi({}).attach();
  }
}
