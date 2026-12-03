// Case 1 with `forwardRef()` on both sides, built as CommonJS.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from '../two-services/forward-ref/app.module.ts';

void bootstrap(AppModule);
