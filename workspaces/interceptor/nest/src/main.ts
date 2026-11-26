// The entry point: staff pages behind a bearer token, and a global audit interceptor
// (`APP_INTERCEPTOR`).
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { StaffModule } from './staff.module.ts';

await bootstrap(StaffModule);
