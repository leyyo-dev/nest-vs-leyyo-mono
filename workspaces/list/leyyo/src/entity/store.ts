import { PostgresRecordStore } from '@leyyo/record-postgres';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

/** The PostgreSQL schema of the entity row; the suite creates and drops it. */
export const SCHEMA = 'nvl_list_leyyo';

// The entity store `main` on PostgreSQL (`SQL_POSTGRES_*`), attached when the entry imports this.
const database = SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach();
PostgresRecordStore.create('main').database(database).schema(SCHEMA).attach();
