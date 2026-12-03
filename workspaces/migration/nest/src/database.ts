import type { DataSourceOptions } from 'typeorm';

/**
 * Where PostgreSQL is (`SQL_POSTGRES_*`), with the schema of the run (`NVL_MIGRATION_SCHEMA`) as
 * the search path, for the application and for the data source of the TypeORM CLI.
 */
export const DATABASE = {
  type: 'postgres',
  host: process.env['SQL_POSTGRES_HOST'] ?? '127.0.0.1',
  port: Number(process.env['SQL_POSTGRES_PORT'] ?? 5432),
  username: process.env['SQL_POSTGRES_USER'] ?? '',
  password: process.env['SQL_POSTGRES_PASSWORD'] ?? '',
  database: process.env['SQL_POSTGRES_DATABASE'] ?? '',
  // The schema of the run is the search path, so the SQL of a migration names its tables plainly.
  extra: { options: `-c search_path=${process.env['NVL_MIGRATION_SCHEMA'] ?? 'nvl_migration'}` },
} satisfies DataSourceOptions;
