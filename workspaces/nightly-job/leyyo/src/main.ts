// The entry point as the READMEs of the scheduler tell a service with more than one pod: the
// nightly report, timed by croner, its runs claimed in the scheduler's store on the system records
// of the entity store on PostgreSQL (`SQL_POSTGRES_*`).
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
