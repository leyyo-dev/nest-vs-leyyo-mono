// The entry point of the signed-in callers as documented: `AuthGuard` on the controller and
// `scope: (req) => req.user?.sub` in `IdempotencyModule.forRoot`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { ScopedAppModule } from './secured/scoped.module.ts';

await bootstrap(ScopedAppModule);
