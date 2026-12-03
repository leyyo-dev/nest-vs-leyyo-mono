// Mistake 3: `@Report` twice on one method.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './twice/app.module.ts';

await bootstrap(AppModule);
