// The routes as first written, with `routeConflictPolicy: { shadow: 'error' }` ("Controllers"
// page): the start fails on `/bikes/featured` declared after `/bikes/:id`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './app.module.ts';

// eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- NestJS declares its options as a class and documents them as an object literal
await bootstrap(AppModule, undefined, { routeConflictPolicy: { shadow: 'error' } });
