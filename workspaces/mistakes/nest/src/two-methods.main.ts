// Mistake 3, the other form: `@Get` and `@Post` on one handler.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './two-methods/app.module.ts';

await bootstrap(AppModule);
