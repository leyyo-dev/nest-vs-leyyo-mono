// Case 1, as first written, built as CommonJS.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from '../two-services/naive/app.module.ts';

void bootstrap(AppModule);
