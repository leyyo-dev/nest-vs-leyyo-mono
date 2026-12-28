// The customer list as first written: no allow-list of fields, no check of the window.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './naive/app.module.ts';
import { setupDocs } from './shop/docs.ts';

await bootstrap(AppModule, setupDocs);
