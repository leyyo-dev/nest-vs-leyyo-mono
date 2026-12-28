// Case 5 without the import cycle, fixed: `forwardRef()` around the token on both sides.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './eager/fixed/app.module.ts';

await bootstrap(AppModule);
