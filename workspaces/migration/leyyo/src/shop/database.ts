import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

/**
 * Attaches PostgreSQL (`SQL_POSTGRES_*`) with the schema of the run (`NVL_MIGRATION_SCHEMA`) as
 * the search path, so the tables and the history of the migrations live in that schema.
 */
export const attachDatabase = (): void => {
  const schema = process.env['NVL_MIGRATION_SCHEMA'] ?? 'nvl_migration';
  SqlPostgres.create()
    .configure(SQL_POSTGRES_CONFIG)
    .native({ options: `-c search_path=${schema}` })
    .attach();
};
