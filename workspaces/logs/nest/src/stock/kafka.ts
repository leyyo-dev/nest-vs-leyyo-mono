import type { INestApplication } from '@nestjs/common';
import { Transport, type MicroserviceOptions } from '@nestjs/microservices';
import { KAFKA_BROKERS } from '../shop/topics.ts';

/** Makes the stock service a hybrid application: its HTTP routes plus a Kafka microservice. */
export const connectKafka = async (app: INestApplication): Promise<void> => {
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.KAFKA,
    options: {
      client: { clientId: 'stock', brokers: KAFKA_BROKERS },
      consumer: { groupId: process.env['SAMPLE_GROUP_ID'] ?? 'stock-service' },
      subscribe: { fromBeginning: true },
    },
  });
  await app.startAllMicroservices();
};
