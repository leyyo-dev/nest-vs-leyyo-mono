// The entry point as the READMEs of the scheduler tell a service with more than one pod: the
// nightly report, timed by croner, its runs claimed in the scheduler's store on the system records
// of the entity store on PostgreSQL (`SQL_POSTGRES_*`), and the lock store on the same records,
// which a job that must not overlap needs since `@leyyo/scheduler-records` 2.0.6.
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './nightly-report.scheduler.ts';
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
