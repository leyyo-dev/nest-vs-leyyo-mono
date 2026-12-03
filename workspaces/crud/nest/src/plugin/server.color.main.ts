// The bike service after `Bike` gained `color`, built with the Swagger CLI plugin.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { setupDocs } from '../shop/docs.ts';
import { AppModule } from './color/app.module.ts';

await bootstrap(AppModule, setupDocs);
