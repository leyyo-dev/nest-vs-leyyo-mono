// Case 6, as first written: two async factories, each injects the other.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './factories/naive/app.module.ts';

await bootstrap(AppModule);
