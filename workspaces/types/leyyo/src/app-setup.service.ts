import { config, Injectable, OnBootstrap } from '@leyyo/core';
import { OpenApiProvider } from '@leyyo/doc-openapi';
import { NodeHttpProvider } from '@leyyo/server-node';
import { PrjConfig } from './prj.config.ts';

/**
 * Attaches the HTTP server on `PRJ_HOST` and `PRJ_PORT` and the OpenAPI document of its routes
 * (`/infra/openapi.json`, served when `API_DOC_IS_SERVED` is on) once the config is loaded.
 */
@Injectable()
export class ShopAppSetup {
  /** Attaches the server of `node:http` and the document. */
  @OnBootstrap()
  attach(): void {
    const prj = config.get(PrjConfig);
    NodeHttpProvider.create().http({ port: prj.port, host: prj.host }).attach();
    OpenApiProvider.create().attach();
  }
}
