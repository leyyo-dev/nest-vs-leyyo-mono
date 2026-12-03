import { config, Injectable, OnBootstrap } from '@leyyo/core';
import { FetchProvider } from '@leyyo/http-fetch';
import { StockRemoteConfig } from './stock-remote.config.ts';

/** Attaches the provider that sends the outgoing requests, through the `fetch` of Node.js. */
@Injectable()
export class HttpClientSetup {
  /** Attaches the fetch provider with the time limit of the calls. */
  @OnBootstrap()
  attach(): void {
    FetchProvider.create()
      .client({ timeoutMs: config.get(StockRemoteConfig).timeoutMs })
      .attach();
  }
}
