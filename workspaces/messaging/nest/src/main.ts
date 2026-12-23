// The entry point: a hybrid application, the HTTP routes of the events plus a Kafka microservice
// (`connectMicroservice`) for its events, as the documentation sets it up; no
// `inheritAppConfig`, which the hybrid chapter mentions as an option.
import { Transport, type MicroserviceOptions } from '@nestjs/microservices';
import { EventsModule, KAFKA_BROKERS } from './events.controller.ts';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';

// The suite starts more than one process (two partitions, nvl-t993): each in a group of its own, and one with the
// documented `run.partitionsConsumedConcurrently`; without the keys, the defaults of the docs.
const groupId = process.env['NEST_KAFKA_GROUP_ID'] ?? 'nest-vs-leyyo-messaging-nest';
const atOnce = process.env['NEST_KAFKA_PARTITIONS_AT_ONCE'];

await bootstrap(EventsModule, async (app) => {
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.KAFKA,
    options: {
      client: { clientId: 'shop', brokers: KAFKA_BROKERS },
      consumer: { groupId },
      subscribe: { fromBeginning: true },
      ...(atOnce === undefined ? {} : { run: { partitionsConsumedConcurrently: Number(atOnce) } }),
    },
  });
  await app.startAllMicroservices();
});
