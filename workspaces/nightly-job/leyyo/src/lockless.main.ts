// The entry point of a team that plugged in the shared store and forgot the lock store: `main.ts`
// without `locks.use(...)`, so nothing can hold the lock of a job that must not overlap.
import './guard.ts';
import './app-setup.service.ts';
import './nightly-report.scheduler.ts';
import { lifecycle } from '@leyyo/core';
import { CronerProvider } from '@leyyo/scheduler-croner';
import { PostgresEntityStore } from '@leyyo/entity-postgres';
import { recordsSchedulerStore } from '@leyyo/scheduler-records';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

const database = SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach();
PostgresEntityStore.create('main').database(database).attach();
CronerProvider.create()
  .scheduler({ store: recordsSchedulerStore({ store: 'main', shouldCreateCollections: true }) })
  .attach();

await lifecycle.start();
