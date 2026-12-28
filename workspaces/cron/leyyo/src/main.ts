// The entry point: a job every two seconds. Every replica runs this entry; the scheduler's store on
// PostgreSQL (`SQL_POSTGRES_*`), on the system records of the entity store, lets one replica claim
// each tick. The lock store on the same records holds the lock of the running job, which a job that
// must not overlap needs since `@leyyo/scheduler-records` 2.0.6.
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './tick.scheduler.ts';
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
