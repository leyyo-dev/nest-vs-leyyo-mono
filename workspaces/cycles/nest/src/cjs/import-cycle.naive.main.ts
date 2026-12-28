// Case 3, as first written, built as CommonJS.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from '../import-cycle/naive/app.module.ts';

void bootstrap(AppModule);
