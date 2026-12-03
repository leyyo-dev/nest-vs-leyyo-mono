// Case 1, as first written, built as CommonJS.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from '../two-services/naive/app.module.ts';

void bootstrap(AppModule);
