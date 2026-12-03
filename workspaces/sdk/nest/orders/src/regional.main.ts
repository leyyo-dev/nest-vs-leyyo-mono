// A regional inventory, a third service between a caller and the central inventory: it serves
// the routes of the inventory and calls the central one at `UPSTREAM_BASE_URL` through the client
// of the shared library.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './regional/app.module.ts';

await bootstrap(AppModule);
