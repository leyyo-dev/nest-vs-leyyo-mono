import { Injectable, OnBootstrap } from '@leyyo/core';
import { AsyncApiProvider } from '@leyyo/doc-asyncapi';
import { OpenApiProvider } from '@leyyo/doc-openapi';

/** Attaches the two API documents, with no option of their own. */
@Injectable()
export class ApiDocSetup {
  /** The documents are served at `/infra/openapi.json` and `/infra/asyncapi.json`. */
  @OnBootstrap()
  attach(): void {
    OpenApiProvider.create().openapi({}).attach();
    AsyncApiProvider.create().asyncapi({}).attach();
  }
}
