import { config, Injectable, OnBootstrap } from '@leyyo/core';
import { FetchProvider } from '@leyyo/http-fetch';
import { InventoryRemoteConfig } from './inventory-remote.config.ts';

/** Attaches the provider that sends the outgoing requests, through the `fetch` of Node.js. */
@Injectable()
export class HttpClientSetup {
  /** Attaches the fetch provider with the time limit of the calls. */
  @OnBootstrap()
  attach(): void {
    const timeoutMs = config.get(InventoryRemoteConfig).timeoutMs;
    FetchProvider.create().client({ timeoutMs }).attach();
  }
}
