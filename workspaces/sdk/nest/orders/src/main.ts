// The orders service: it calls the inventory service at `INVENTORY_REMOTE_BASE_URL` through the
// client of the shared library.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule);
