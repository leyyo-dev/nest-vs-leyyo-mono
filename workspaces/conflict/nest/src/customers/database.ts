/** Where PostgreSQL is (`DATABASE_*`), for both ORMs; the tables live in the schema `nvl_conflict`. */
export const DATABASE = {
  host: process.env['DATABASE_HOST'] ?? '127.0.0.1',
  port: Number(process.env['DATABASE_PORT'] ?? 5432),
  user: process.env['DATABASE_USER'] ?? '',
  password: process.env['DATABASE_PASSWORD'] ?? '',
  database: process.env['DATABASE_NAME'] ?? '',
  schema: 'nvl_conflict',
};
