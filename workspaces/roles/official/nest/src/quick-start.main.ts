// The entry point of the quick start as it is: the module's own global guard of
// `@nestjs/authentication` and the `RolesGuard` of the authorization chapter as `APP_GUARD`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { QuickStartAppModule } from './app.module.ts';

await bootstrap(QuickStartAppModule);
