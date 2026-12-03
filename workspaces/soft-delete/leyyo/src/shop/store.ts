import { pipeline } from '@leyyo/core';
import { entityContext } from '@leyyo/entity';
import { PostgresEntityStore } from '@leyyo/entity-postgres';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';
import { SCHEMA } from './schema.ts';
import { shopCtx } from './shop-ctx.ts';
import { userEnricher } from './user.enricher.ts';

// The entity store `main` on PostgreSQL (`SQL_POSTGRES_*`), attached when an entry point imports
// this module, and the user of a call for `createdBy`, `updatedBy` and the trash records.
const database = SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach();
PostgresEntityStore.create('main').database(database).schema(SCHEMA).attach();

entityContext.use({ user: () => shopCtx.userId });
pipeline.use(userEnricher);
