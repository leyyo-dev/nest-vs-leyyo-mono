import { Injectable, OnBootstrap } from '@leyyo/core';
import { FetchProvider } from '@leyyo/http-fetch';

/** Attaches the provider that sends the outgoing requests, through the `fetch` of Node.js. */
@Injectable()
export class HttpClientSetup {
  /** Attaches the fetch provider. */
  @OnBootstrap()
  attach(): void {
    FetchProvider.create().client({ timeoutMs: 3000 }).attach();
  }
}
