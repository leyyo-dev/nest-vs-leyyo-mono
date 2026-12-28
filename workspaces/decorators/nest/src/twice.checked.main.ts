// Mistake 3 with the checks written by hand.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './twice-checked/app.module.ts';

await bootstrap(AppModule);
