import type { INestApplication } from '@nestjs/common';
import { Transport, type MicroserviceOptions } from '@nestjs/microservices';
import { ENV } from './env.ts';

/**
 * Makes the application a hybrid one: its HTTP routes plus a Kafka microservice for its events.
 * `inheritAppConfig` hands the global pipes and interceptors of the application to the
 * microservice too; the hybrid chapter leaves it off by default.
 */
export const connectKafka = async (
  app: INestApplication,
  inheritAppConfig = false,
): Promise<void> => {
  app.connectMicroservice<MicroserviceOptions>(
    {
      transport: Transport.KAFKA,
      options: {
        client: { clientId: 'shop', brokers: ENV.kafkaBrokers },
        consumer: { groupId: `${ENV.cache.prefix}.stock` },
        subscribe: { fromBeginning: true },
      },
    },
    { inheritAppConfig },
  );
  await app.startAllMicroservices();
};
