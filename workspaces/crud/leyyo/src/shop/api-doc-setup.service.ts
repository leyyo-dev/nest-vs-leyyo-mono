import { Injectable, OnBootstrap } from '@leyyo/core';
import { OpenApiProvider } from '@leyyo/doc-openapi';

/** Attaches the OpenAPI document, with no option of its own. */
@Injectable()
export class ApiDocSetup {
  /** The document is served at `/infra/openapi.json`. */
  @OnBootstrap()
  attach(): void {
    OpenApiProvider.create().openapi({}).attach();
  }
}
