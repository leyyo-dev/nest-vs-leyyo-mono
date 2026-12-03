// The entry point of the row without extra code: the customers on PostgreSQL (`SQL_POSTGRES_*`),
// and a unique constraint answers as `@leyyo/sql` maps it.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './plain/customers.controller.ts';
import { lifecycle } from '@leyyo/core';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach();

await lifecycle.start();
