import { Injectable, OnBootstrap } from '@leyyo/core';
import { OpenApiProvider } from '@leyyo/doc-openapi';
import { NodeHttpProvider } from '@leyyo/server-node';

/**
 * Attaches the HTTP server on 127.0.0.1 and `PORT` and the OpenAPI document of its routes
 * (`/infra/openapi.json`, served when `API_DOC_IS_SERVED` is on) once the config is loaded.
 */
@Injectable()
export class ShopAppSetup {
  /** Attaches the server of `node:http` and the document. */
  @OnBootstrap()
  attach(): void {
    NodeHttpProvider.create().http({ host: '127.0.0.1' }).attach();
    OpenApiProvider.create().attach();
  }
}
