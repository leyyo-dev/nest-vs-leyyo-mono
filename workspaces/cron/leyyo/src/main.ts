// The entry point: a job every two seconds. Every replica runs this entry; the scheduler's store on
// PostgreSQL (`SQL_POSTGRES_*`), on the system records of the entity store, lets one replica claim
// each tick.
import './guard.ts';
import './app-setup.service.ts';
import './tick.scheduler.ts';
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
