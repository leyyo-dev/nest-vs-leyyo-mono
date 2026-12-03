// The entry point: `POST /orders/:id/confirm` for a manager. `bootstrap` adds the global
// `ValidationPipe` as the "Validation" page of the documentation does, in the entry point.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './shop/app.module.ts';

await bootstrap(AppModule);
