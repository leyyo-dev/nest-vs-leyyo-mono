// The entry point: the GitHub webhook on `@nestjs/webhooks`, the raw body kept as the chapter
// asks (`rawBody: true`).
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { HooksModule } from './hooks.module.ts';

// eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- NestJS declares its options as a class and documents them as an object literal
await bootstrap(HooksModule, undefined, { rawBody: true });
