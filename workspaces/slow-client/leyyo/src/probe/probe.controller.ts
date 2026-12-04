import type { Server } from 'node:http';
import { Inject, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { ServerDesk } from '../shop/server-desk.ts';
import { ServerStateDto, type ServerState } from './server-state.dto.ts';

/** What the scenarios read of the process while slow clients hold their connections. */
@Controller({ path: '/probe' })
@Public()
export class ProbeController {
  @Inject(ServerDesk)
  private accessor _desk!: ServerDesk;

  /** The time limits of the `node:http` server, its open connections and the memory of the process. */
  @Get('/server')
  @Output(ServerStateDto)
  async server(): Promise<ServerState> {
    const server = this._desk.server as Server & { connectionsCheckingInterval?: number };
    const connections = await new Promise<number>((resolve) => {
      server.getConnections((_, count) => {
        resolve(count);
      });
    });
    (globalThis as { gc?: () => void }).gc?.();
    const memory = process.memoryUsage();
    // Node.js leaves it unset when the server has no limit; its types say a number.
    const { maxConnections } = server as { maxConnections?: number };
    return {
      headersTimeout: server.headersTimeout,
      requestTimeout: server.requestTimeout,
      keepAliveTimeout: server.keepAliveTimeout,
      timeout: server.timeout,
      connectionsCheckingInterval: server.connectionsCheckingInterval ?? -1,
      maxConnections: maxConnections ?? 0,
      connections,
      rssBytes: memory.rss,
      heapUsedBytes: memory.heapUsed,
      arrayBuffersBytes: memory.arrayBuffers,
    };
  }
}
