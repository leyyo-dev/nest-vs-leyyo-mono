// The entry point of `main.ts` with the job that asks to be made up for: `delivery` and
// `misfirePolicy` on its `@Scheduler`; the setup is the same.
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './recovering-report.scheduler.ts';
import { lifecycle } from '@leyyo/core';
import { CronerProvider } from '@leyyo/scheduler-croner';
import { PostgresRecordStore } from '@leyyo/record-postgres';
import { LockRecords } from '@leyyo/lock-records';
import { SchedulerRecords } from '@leyyo/scheduler-records';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

const database = SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach();
PostgresRecordStore.create('main').database(database).attach();
LockRecords.create().configure({ store: 'main' }).attach();
SchedulerRecords.create().configure({ store: 'main', shouldCreateCollections: true }).attach();
CronerProvider.create().attach();

await lifecycle.start();
