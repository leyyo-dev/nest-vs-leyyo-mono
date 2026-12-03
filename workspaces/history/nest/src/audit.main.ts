// The entry point of the community row as its README sets it up: `@nest-toolbox/typeorm-audit-log`
// is told which entity to audit. Its published build does not start; see `audit-patched.main.ts`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AuditAppModule } from './audit/app.module.ts';

await bootstrap(AuditAppModule);
