// Mistake 3, the other form: `@Get` and `@Post` on one handler.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './two-methods/app.module.ts';

await bootstrap(AppModule);
