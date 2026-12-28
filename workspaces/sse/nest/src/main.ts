// The stock feed of the shop as server-sent events on the Express adapter, the default of NestJS.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule);
