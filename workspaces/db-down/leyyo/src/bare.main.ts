// The entry point of the row where readiness is not wired: `@leyyo/app-infra` is not imported.
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './about.controller.ts';
import './bikes.controller.ts';
import { lifecycle } from '@leyyo/core';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach();

await lifecycle.start();
