// The bike service after `Bike` gained `color`, every place changed.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { setupDocs } from './shop/docs.ts';
import { AppModule } from './color/app.module.ts';

await bootstrap(AppModule, setupDocs);
