// The entry point of the forgotten option: signed-in callers and `IdempotencyModule.forRoot()`
// without `scope`.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { UnscopedAppModule } from './secured/unscoped.module.ts';

await bootstrap(UnscopedAppModule);
