// The entry point of the community row once it starts: the README's setup plus a global provider
// of the token the published build of the package asks for.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { PatchedAuditAppModule } from './audit/patched-app.module.ts';

await bootstrap(PatchedAuditAppModule);
