import type { DynamicModule, Type } from '@nestjs/common';
import { Transport, type MicroserviceOptions } from '@nestjs/microservices';
import { WsAdapter } from '@nestjs/platform-ws';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { ENV } from './env.ts';

/**
 * Starts the orders service as the hybrid application of the documentation: HTTP, GraphQL and
 * WebSocket (the `ws` adapter) on `PORT`, and a Kafka microservice for the stock's event.
 */
export async function bootstrapOrders(module: Type | DynamicModule): Promise<void> {
  await bootstrap(module, async (app) => {
    app.useWebSocketAdapter(new WsAdapter(app));
    app.connectMicroservice<MicroserviceOptions>({
      transport: Transport.KAFKA,
      options: {
        client: { clientId: 'orders', brokers: ENV.brokers },
        consumer: { groupId: ENV.groupId },
        subscribe: { fromBeginning: true },
      },
    });
    await app.startAllMicroservices();
  });
}
