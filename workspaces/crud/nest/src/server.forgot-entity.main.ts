// `color` added to `CreateBikeDto` but not to the `Bike` entity.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { setupDocs } from './shop/docs.ts';
import { AppModule } from './forgot-entity/app.module.ts';

await bootstrap(AppModule, setupDocs);
