// The small shop API (a list, a read, a validated write) on the Express adapter, the default of
// NestJS.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule);
