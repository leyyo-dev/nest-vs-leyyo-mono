/** Where PostgreSQL is: the same `SQL_POSTGRES_*` keys the Leyyo application reads. */
export const DATABASE = {
  host: process.env['SQL_POSTGRES_HOST'] ?? '127.0.0.1',
  port: Number(process.env['SQL_POSTGRES_PORT'] ?? 5432),
  user: process.env['SQL_POSTGRES_USER'] ?? '',
  password: process.env['SQL_POSTGRES_PASSWORD'] ?? '',
  database: process.env['SQL_POSTGRES_DATABASE'] ?? '',
};
