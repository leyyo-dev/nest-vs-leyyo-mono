// Case 1, the fix after a move: something imports the payments first, as a new controller of the
// payments would.
import './two-services/wrapper/payments.service.ts';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './two-services/wrapper/app.module.ts';

await bootstrap(AppModule);
