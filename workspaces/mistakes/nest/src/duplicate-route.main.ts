// Mistake 5: one route declared twice.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './duplicate-route/app.module.ts';

await bootstrap(AppModule);
