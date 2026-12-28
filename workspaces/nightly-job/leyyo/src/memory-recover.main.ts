// The entry point of `memory.main.ts` with the job that asks to be made up for: without a shared
// store there is nobody to take a run over from.
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './recovering-report.scheduler.ts';
import { lifecycle } from '@leyyo/core';
import { CronerProvider } from '@leyyo/scheduler-croner';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach();
CronerProvider.create().attach();

await lifecycle.start();
