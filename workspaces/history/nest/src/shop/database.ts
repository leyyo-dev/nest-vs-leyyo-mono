import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import type { EntitySchema } from 'typeorm';

/** An entity class, as `entities` of the options takes it. */
type EntityClass = (new () => object) | EntitySchema;

/**
 * PostgreSQL as the database chapter of the NestJS documentation sets it up, in the schema
 * `nvl_history` of the suite (`SQL_POSTGRES_*`); the tables come from the entities.
 */
export const databaseOf = (entities: readonly EntityClass[]): TypeOrmModuleOptions => ({
  type: 'postgres',
  host: process.env['SQL_POSTGRES_HOST'] ?? '127.0.0.1',
  port: Number(process.env['SQL_POSTGRES_PORT'] ?? 5432),
  username: process.env['SQL_POSTGRES_USER'] ?? '',
  password: process.env['SQL_POSTGRES_PASSWORD'] ?? '',
  database: process.env['SQL_POSTGRES_DATABASE'] ?? '',
  schema: 'nvl_history',
  entities: [...entities],
  synchronize: true,
  // The database is shared with other topics: no extension is installed into it. The uuid keys of
  // the community row use `gen_random_uuid()` of PostgreSQL itself.
  installExtensions: false,
  uuidExtension: 'pgcrypto',
});
