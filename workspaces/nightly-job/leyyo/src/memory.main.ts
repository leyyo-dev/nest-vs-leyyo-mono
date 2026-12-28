// The entry point of a team that forgot the shared store: the timing provider alone, so the runs
// are kept in the memory of each pod.
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './nightly-report.scheduler.ts';
import { lifecycle } from '@leyyo/core';
import { CronerProvider } from '@leyyo/scheduler-croner';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach();
CronerProvider.create().attach();

await lifecycle.start();
