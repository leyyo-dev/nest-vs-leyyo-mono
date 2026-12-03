// Mistake 7: a secret left in a log call; the default logger.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './secret-log/app.module.ts';

await bootstrap(AppModule);
