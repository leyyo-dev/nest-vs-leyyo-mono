// Case 4, as first written, built as CommonJS.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from '../modules/naive/app.module.ts';

void bootstrap(AppModule);
