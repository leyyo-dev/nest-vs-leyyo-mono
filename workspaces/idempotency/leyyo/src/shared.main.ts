// The entry point for a service of several pods, as the READMEs tell it: the same routes, the keys
// in `@leyyo/caller-idempotency-records` and the running calls in `@leyyo/lock-records`, both on
// the system records of a record store on PostgreSQL (`SQL_POSTGRES_*`). Every pod started with it
// shares the keys of the others (nvl-t1133).
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/ledger.controller.ts';
import './keyed/charges.controller.ts';
import { lifecycle } from '@leyyo/core';
import { IdempotencyRecords } from '@leyyo/caller-idempotency-records';
import { LockRecords } from '@leyyo/lock-records';
import { PostgresRecordStore } from '@leyyo/record-postgres';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

const database = SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach();
PostgresRecordStore.create('main').database(database).attach();
LockRecords.create().configure({ store: 'main' }).attach();
IdempotencyRecords.create().configure({ store: 'main' }).attach();

await lifecycle.start();
