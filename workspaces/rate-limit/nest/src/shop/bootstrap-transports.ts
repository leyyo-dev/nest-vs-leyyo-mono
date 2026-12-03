import type { DynamicModule, Type } from '@nestjs/common';
import { Transport, type MicroserviceOptions } from '@nestjs/microservices';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { WsAdapter } from '@nestjs/platform-ws';
import { join } from 'node:path';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';

/**
 * Starts a module as the hybrid application of the documentation: HTTP, GraphQL and WebSocket
 * (the `ws` adapter) on `PORT`, the gRPC microservice on `GRPC_PORT`. With `TRUST_PROXY` set, the
 * `trust proxy` option of Express, as the Proxies section of `@nestjs/throttler` tells.
 */
export async function bootstrapTransports(module: Type | DynamicModule): Promise<void> {
  await bootstrap(module, async (app) => {
    const trustProxy = process.env['TRUST_PROXY'];
    if (trustProxy !== undefined) {
      (app as NestExpressApplication).set('trust proxy', trustProxy);
    }
    app.useWebSocketAdapter(new WsAdapter(app));
    app.connectMicroservice<MicroserviceOptions>({
      transport: Transport.GRPC,
      options: {
        package: 'velo.shop.v1',
        protoPath: join(import.meta.dirname, '../proto/stock.proto'),
        url: `127.0.0.1:${process.env['GRPC_PORT'] ?? '7264'}`,
      },
    });
    await app.startAllMicroservices();
  });
}
