// The entry point of the community row: the same guards, the current user in the store of
// `nestjs-cls` instead of a request-scoped provider.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { ClsAppModule } from './cls/app.module.ts';

await bootstrap(ClsAppModule);
