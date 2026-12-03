// The customer list of the shop: `GET /customers` and `POST /customers/filter`, hand-written.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './app.module.ts';
import { setupDocs } from './shop/docs.ts';

await bootstrap(AppModule, setupDocs);
