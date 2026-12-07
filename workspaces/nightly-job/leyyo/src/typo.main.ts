// The entry point of `main.ts` with the job whose time zone has a typing mistake.
import './guard.ts';
import './app-setup.service.ts';
import './typo-report.scheduler.ts';
import { lifecycle } from '@leyyo/core';
import { CronerProvider } from '@leyyo/scheduler-croner';
import { PostgresRecordStore } from '@leyyo/record-postgres';
import { locks } from '@leyyo/lock';
import { recordsLockStore } from '@leyyo/lock-records';
import { recordsSchedulerStore } from '@leyyo/scheduler-records';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

const database = SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach();
PostgresRecordStore.create('main').database(database).attach();
locks.use(recordsLockStore({ store: 'main' }));
CronerProvider.create()
  .scheduler({ store: recordsSchedulerStore({ store: 'main', shouldCreateCollections: true }) })
  .attach();

await lifecycle.start();
