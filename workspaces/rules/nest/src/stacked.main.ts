// Two mixins on one controller: `CountedController(CrudController(...), ...)`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './stacked/app.module.ts';

await bootstrap(AppModule);
