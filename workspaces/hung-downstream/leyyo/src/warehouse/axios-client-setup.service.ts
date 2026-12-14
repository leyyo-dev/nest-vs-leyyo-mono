import { Injectable, OnBootstrap } from '@leyyo/core';
import { AxiosProvider } from '@leyyo/http-axios';

/**
 * Attaches the provider that sends the outgoing requests through axios on `node:http`, the HTTP
 * stack of the NestJS shop, in place of the `fetch` of Node.js (`axios.main.ts`).
 */
@Injectable()
export class AxiosClientSetup {
  /** Attaches the axios provider. */
  @OnBootstrap()
  attach(): void {
    AxiosProvider.create().attach();
  }
}
