import { config, hub, Injectable, OnBootstrap } from '@leyyo/core';
import { HttpClient, httpHookTransport } from '@leyyo/http';
import { FetchProvider } from '@leyyo/http-fetch';
import { PrjConfig } from '../shop/prj.config.ts';

/**
 * Gives the hub its transport: the HTTP hooks of the central application, polled by this process
 * under its own name, so every process of the service hears every change.
 */
@Injectable()
export class HubSetup {
  /** Attaches the HTTP client provider and the hub's transport. */
  @OnBootstrap()
  attach(): void {
    const prj = config.get(PrjConfig);
    FetchProvider.create().client({ timeoutMs: 3000 }).attach();
    const central = new HttpClient({
      name: 'hook-server',
      baseUrl: prj.hookServerUrl,
      audience: 'internal',
      shouldSendCorrelationId: false,
    });
    hub.use(httpHookTransport(central, { pollMs: prj.hookPollMs, instance: prj.pod }));
  }
}
