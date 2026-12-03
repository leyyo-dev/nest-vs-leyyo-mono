// Case 4, as first written, built as CommonJS.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from '../modules/naive/app.module.ts';

void bootstrap(AppModule);
