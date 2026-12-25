// The entry point for a service of several pods: `@nestjs/idempotency` with a PostgreSQL store of
// the application's own (`SQL_POSTGRES_*`); every process started with it shares the keys.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { SharedAppModule } from './shared/app.module.ts';

await bootstrap(SharedAppModule);
