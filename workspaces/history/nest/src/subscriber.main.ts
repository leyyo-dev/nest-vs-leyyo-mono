// The entry point of the row a team writes: a TypeORM subscriber with the user from `nestjs-cls`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { SubscriberAppModule } from './subscriber/app.module.ts';

await bootstrap(SubscriberAppModule);
