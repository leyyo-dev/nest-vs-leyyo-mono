// Mistake 2: `@Report` and `@Export`, which the team means as either-or, on one method.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './conflict/app.module.ts';

await bootstrap(AppModule);
