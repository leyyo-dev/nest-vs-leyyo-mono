import { ClientsModule, Transport } from '@nestjs/microservices';
import { ENV } from './env.ts';

/** The Kafka producer of the stock service, as the Kafka chapter registers a client. */
export const StockEventsClient = ClientsModule.register([
  {
    name: 'STOCK_EVENTS',
    transport: Transport.KAFKA,
    options: { client: { clientId: 'stock', brokers: ENV.brokers }, producerOnlyMode: true },
  },
]);

/** The gRPC client of the orders service, as the gRPC chapter registers a client. */
export const StockRpcClient = ClientsModule.register([
  {
    name: 'STOCK_PACKAGE',
    transport: Transport.GRPC,
    options: { package: 'velo.shop.v1', protoPath: ENV.protoPath, url: ENV.stockGrpcUrl },
  },
]);
