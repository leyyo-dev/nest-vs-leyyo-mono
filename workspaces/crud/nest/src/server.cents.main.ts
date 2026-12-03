// The bike service after `price` was renamed to `priceCents`, every place changed.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { setupDocs } from './shop/docs.ts';
import { AppModule } from './cents/app.module.ts';

await bootstrap(AppModule, setupDocs);
