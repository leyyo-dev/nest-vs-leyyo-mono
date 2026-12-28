// Case 1 with `forwardRef()` on both sides and the `WrapperType` of the SWC recipe for ES modules.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './two-services/wrapper/app.module.ts';

await bootstrap(AppModule);
