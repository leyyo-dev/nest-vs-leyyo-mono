// The entry point of the row "rawBody forgotten": the same guard, `NestFactory.create` without
// `rawBody: true`.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { HooksModule } from './hooks.module.ts';

await bootstrap(HooksModule);
