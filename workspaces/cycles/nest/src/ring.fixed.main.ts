// Case 2, fixed: `forwardRef()` and the `WrapperType` on every side of the ring.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './ring/fixed/app.module.ts';

await bootstrap(AppModule);
