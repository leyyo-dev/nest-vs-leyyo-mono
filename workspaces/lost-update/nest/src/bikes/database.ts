/** Where PostgreSQL is (`SQL_POSTGRES_*`, the keys the Leyyo side reads too); the table lives in `nvl_lost_update`. */
export const DATABASE = {
  host: process.env['SQL_POSTGRES_HOST'] ?? '127.0.0.1',
  port: Number(process.env['SQL_POSTGRES_PORT'] ?? 5432),
  user: process.env['SQL_POSTGRES_USER'] ?? '',
  password: process.env['SQL_POSTGRES_PASSWORD'] ?? '',
  database: process.env['SQL_POSTGRES_DATABASE'] ?? '',
  schema: 'nvl_lost_update',
  /** `statement_timeout` of pg in milliseconds; none when the key is missing. */
  statementTimeoutMs: process.env['SQL_POSTGRES_STATEMENT_TIMEOUT_MS'],
};
