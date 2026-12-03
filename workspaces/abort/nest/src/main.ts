// The quote desk of the shop on the Express adapter, the default of NestJS: every route waits
// long, on the warehouse service at `WAREHOUSE_BASE_URL` or on work in steps.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule);
