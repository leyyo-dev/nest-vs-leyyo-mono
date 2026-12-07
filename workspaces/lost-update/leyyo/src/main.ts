// The entry point: every row of the Leyyo side in one application, each under its own path, on
// one PostgreSQL (`SQL_POSTGRES_*`). The plain, checked and locked rows write the table
// `nvl_lost_update.bikes` with statements of `@leyyo/sql`; the entity row keeps its bikes in the
// entity store on the same connection.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './plain/bikes.controller.ts';
import './checked/bikes.controller.ts';
import './locked/bikes.controller.ts';
import './entity/bike.repo.ts';
import './entity/bike.controller.ts';
import './entity/strict-bike.controller.ts';
import { lifecycle } from '@leyyo/core';
import { PostgresRecordStore } from '@leyyo/record-postgres';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach();
PostgresRecordStore.create().database('main').schema('nvl_lost_update').attach();

await lifecycle.start();
