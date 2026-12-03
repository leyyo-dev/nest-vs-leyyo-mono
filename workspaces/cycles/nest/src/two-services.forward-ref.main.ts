// Case 1 with the fix of the "Circular dependency" page: `forwardRef()` on both sides.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './two-services/forward-ref/app.module.ts';

await bootstrap(AppModule);
