// The entry point: the GitHub webhook with the raw body of the request kept, as the raw body
// chapter of the documentation sets it up (`rawBody: true`).
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { HooksModule } from './hooks.module.ts';

// eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- NestJS declares its options as a class and documents them as an object literal
await bootstrap(HooksModule, undefined, { rawBody: true });
