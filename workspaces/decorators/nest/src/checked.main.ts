// The checks written by hand, used as meant.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './checked/app.module.ts';

await bootstrap(AppModule);
