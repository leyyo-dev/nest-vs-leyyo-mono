// Case 6, fixed with `ModuleRef`: the gateway reads the ledger when it is used.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './factories/fixed/app.module.ts';

await bootstrap(AppModule);
