// The entry point of the README's row: the service catches `SqlDuplicateError` and throws the
// error of the field.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './named/customers.controller.ts';
import { lifecycle } from '@leyyo/core';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach();

await lifecycle.start();
