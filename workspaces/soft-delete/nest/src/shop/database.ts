import type { TypeOrmModuleOptions } from '@nestjs/typeorm';

/**
 * Where PostgreSQL is (`SQL_POSTGRES_*`, the keys the Leyyo application reads too); the tables
 * live in the schema `nvl_soft_delete_nest`, which the suite creates and drops.
 */
export const DATABASE: TypeOrmModuleOptions = {
  type: 'postgres',
  host: process.env['SQL_POSTGRES_HOST'] ?? '127.0.0.1',
  port: Number(process.env['SQL_POSTGRES_PORT'] ?? 5432),
  username: process.env['SQL_POSTGRES_USER'] ?? '',
  password: process.env['SQL_POSTGRES_PASSWORD'] ?? '',
  database: process.env['SQL_POSTGRES_DATABASE'] ?? '',
  schema: 'nvl_soft_delete_nest',
  autoLoadEntities: true,
  // As the database chapter starts out; it makes the tables of the entities at the start.
  synchronize: true,
};
