// What a handler gets for a partial `PATCH` body.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './patch-keys/app.module.ts';

await bootstrap(AppModule);
