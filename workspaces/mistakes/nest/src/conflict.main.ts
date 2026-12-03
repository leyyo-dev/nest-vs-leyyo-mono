// Mistake 3: two decorators on one parameter that cannot hold together (`@Param` and `@Body`).
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './conflict/app.module.ts';

await bootstrap(AppModule);
