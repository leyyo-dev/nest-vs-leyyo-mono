// Two mixins on one controller: `CountedController(CrudController(...), ...)`.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './stacked/app.module.ts';

await bootstrap(AppModule);
