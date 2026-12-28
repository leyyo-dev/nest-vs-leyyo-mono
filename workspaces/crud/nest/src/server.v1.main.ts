// The bike service as first written: `Bike` with `model` and `price`.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { setupDocs } from './shop/docs.ts';
import { AppModule } from './v1/app.module.ts';

await bootstrap(AppModule, setupDocs);
