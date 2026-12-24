// The entry point of the row "rawBody forgotten": the same module, `NestFactory.create` without
// `rawBody: true`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { HooksModule } from './hooks.module.ts';

await bootstrap(HooksModule);
