// The catalog and the orders of the shop on the Express adapter, the default of NestJS, with the
// time limits Node.js gives its server: NestJS and Express set none.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule);
