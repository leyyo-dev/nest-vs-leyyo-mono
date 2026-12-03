// Case 4, fixed: `forwardRef()` on both sides of the module imports.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './modules/fixed/app.module.ts';

await bootstrap(AppModule);
