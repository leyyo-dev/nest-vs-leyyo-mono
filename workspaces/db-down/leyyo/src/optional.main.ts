// The entry point of the optional row: the same application, the connection marked `.optional()`,
// so the application starts without it and opens it again in the background.
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './about.controller.ts';
import './bikes.controller.ts';
import '@leyyo/app-infra';
import { lifecycle } from '@leyyo/core';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).optional().attach();

await lifecycle.start();
