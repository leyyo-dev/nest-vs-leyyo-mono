// Case 3, fixed: the payments take the orders with `forwardRef()` and the `WrapperType`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './import-cycle/fixed/app.module.ts';

await bootstrap(AppModule);
