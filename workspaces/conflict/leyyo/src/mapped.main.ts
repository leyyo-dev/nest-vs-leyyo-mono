// The entry point of the mapper's row: the plain routes, and one `pipeline.mapError` for all of them.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './plain/customers.controller.ts';
import './mapped/duplicate.mapper.ts';
import { lifecycle } from '@leyyo/core';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach();

await lifecycle.start();
