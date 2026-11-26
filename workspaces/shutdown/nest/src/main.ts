// The entry point: a slow report (2 s), stopped with SIGTERM while it runs; the bootstrap turns on
// `enableShutdownHooks()`, as the documentation says.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { SlowModule } from './slow.controller.ts';

await bootstrap(SlowModule);
