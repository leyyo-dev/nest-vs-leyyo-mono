import type { Server } from 'node:http';
import { Controller, Get } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';

/** What the `node:http` server of the process is set to, and what it holds now. */
interface ServerState {
  headersTimeout: number;
  requestTimeout: number;
  keepAliveTimeout: number;
  /** The socket timeout of the server, `0` when it has none. */
  timeout: number;
  /** The interval at which Node.js looks for requests past their time limits. */
  connectionsCheckingInterval: number;
  /** The most connections the server takes, `0` when it has no limit. */
  maxConnections: number;
  /** The connections open now. */
  connections: number;
  rssBytes: number;
  heapUsedBytes: number;
  arrayBuffersBytes: number;
}

/** What the scenarios read of the process while slow clients hold their connections. */
@Controller('probe')
export class ProbeController {
  constructor(private readonly host: HttpAdapterHost) {}

  /** The time limits of the `node:http` server, its open connections and the memory of the process. */
  @Get('server')
  async server(): Promise<ServerState> {
    const server = this.host.httpAdapter.getHttpServer() as Server & {
      connectionsCheckingInterval?: number;
    };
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
