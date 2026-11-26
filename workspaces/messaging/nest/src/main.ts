// The entry point: a hybrid application, the HTTP routes of the events plus a Kafka microservice
// (`connectMicroservice`) for its events, as the documentation sets it up; no
// `inheritAppConfig`, which the hybrid chapter mentions as an option.
import { Transport, type MicroserviceOptions } from '@nestjs/microservices';
import { EventsModule, KAFKA_BROKERS } from './events.controller.ts';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';

await bootstrap(EventsModule, async (app) => {
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.KAFKA,
    options: {
      client: { clientId: 'shop', brokers: KAFKA_BROKERS },
      consumer: { groupId: 'nest-vs-leyyo-messaging-nest' },
      subscribe: { fromBeginning: true },
    },
  });
  await app.startAllMicroservices();
});
