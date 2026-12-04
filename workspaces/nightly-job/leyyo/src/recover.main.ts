// The entry point of `main.ts` with the job that asks to be made up for: `delivery` and
// `misfirePolicy` on its `@Scheduler`; the setup is the same.
import './guard.ts';
import './app-setup.service.ts';
import './recovering-report.scheduler.ts';
import { lifecycle } from '@leyyo/core';
import { CronerProvider } from '@leyyo/scheduler-croner';
import { PostgresEntityStore } from '@leyyo/entity-postgres';
import { locks } from '@leyyo/lock';
import { recordsLockStore } from '@leyyo/lock-records';
import { recordsSchedulerStore } from '@leyyo/scheduler-records';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

const database = SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach();
PostgresEntityStore.create('main').database(database).attach();
locks.use(recordsLockStore({ store: 'main' }));
CronerProvider.create()
  .scheduler({ store: recordsSchedulerStore({ store: 'main', shouldCreateCollections: true }) })
  .attach();

await lifecycle.start();
