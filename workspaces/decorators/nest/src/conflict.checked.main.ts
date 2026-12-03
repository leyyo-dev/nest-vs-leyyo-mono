// Mistake 2 with the checks written by hand.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './conflict-checked/app.module.ts';

await bootstrap(AppModule);
