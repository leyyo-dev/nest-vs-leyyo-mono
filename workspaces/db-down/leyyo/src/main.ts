// The entry point: the bikes on PostgreSQL (`SQL_POSTGRES_*`) and the probes of `@leyyo/app-infra`.
// The import is all the health code: `@leyyo/sql` registers the check of its connection itself.
// `SQL_POSTGRES_EAGER=true` opens the connection at bootstrap (`CONNECTIONS_START_TRIES` times, 9
// by default, over 13.5 to 27 s), `INFRA_CRITICAL_REQUIRED=true` makes its check critical; all
// config, not code.
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './about.controller.ts';
import './bikes.controller.ts';
import '@leyyo/app-infra';
import { lifecycle } from '@leyyo/core';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach();

await lifecycle.start();
