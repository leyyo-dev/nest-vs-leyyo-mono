// The entry point of release 2: the bikes on PostgreSQL (`SQL_POSTGRES_*`). Importing
// `@leyyo/sql-migrate` gives the application the task `sql.migrate` (`leyyo migrate`) and
// `SQL_MIGRATE_ON_START`; its steps are the SQL files of `src/assets/migrations/postgres/main`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './bikes/bikes.controller.ts';
import '@leyyo/sql-migrate';
import { lifecycle } from '@leyyo/core';
import { attachDatabase } from './shop/database.ts';

attachDatabase();

await lifecycle.start();
