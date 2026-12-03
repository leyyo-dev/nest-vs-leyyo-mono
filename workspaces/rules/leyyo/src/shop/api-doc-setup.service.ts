import { Injectable, OnBootstrap } from '@leyyo/core';
import { OpenApiProvider } from '@leyyo/doc-openapi';

/** Attaches the OpenAPI document of the routes, with no option of its own. */
@Injectable()
export class ApiDocSetup {
  /** Attaches the provider; the document is served at `/infra/openapi.json`. */
  @OnBootstrap()
  attach(): void {
    OpenApiProvider.create().openapi({}).attach();
  }
}
