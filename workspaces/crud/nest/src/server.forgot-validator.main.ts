// `color` added everywhere, but in `CreateBikeDto` without a class-validator decorator.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { setupDocs } from './shop/docs.ts';
import { AppModule } from './forgot-validator/app.module.ts';

await bootstrap(AppModule, setupDocs);
