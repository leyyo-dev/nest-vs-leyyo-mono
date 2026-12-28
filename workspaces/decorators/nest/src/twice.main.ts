// Mistake 3: `@Report` twice on one method.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './twice/app.module.ts';

await bootstrap(AppModule);
