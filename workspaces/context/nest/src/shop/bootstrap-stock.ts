import type { DynamicModule, Type } from '@nestjs/common';
import { Transport, type MicroserviceOptions } from '@nestjs/microservices';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { ENV } from './env.ts';

/** Starts the stock service as a hybrid application: HTTP on `PORT`, gRPC on `GRPC_PORT`. */
export async function bootstrapStock(module: Type | DynamicModule): Promise<void> {
  await bootstrap(module, async (app) => {
    app.connectMicroservice<MicroserviceOptions>({
      transport: Transport.GRPC,
      options: { package: 'velo.shop.v1', protoPath: ENV.protoPath, url: ENV.grpcUrl },
    });
    await app.startAllMicroservices();
  });
}
