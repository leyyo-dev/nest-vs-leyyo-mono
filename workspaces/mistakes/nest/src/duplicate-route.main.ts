// Mistake 5: one route declared twice.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './duplicate-route/app.module.ts';

await bootstrap(AppModule);
