/**
 * Where PostgreSQL is (`SQL_POSTGRES_*`, the keys of the Leyyo application); the table lives in
 * the schema of `SAMPLE_SCHEMA`, one per test file of the suite.
 */
export const DATABASE = {
  host: process.env['SQL_POSTGRES_HOST'] ?? '127.0.0.1',
  port: Number(process.env['SQL_POSTGRES_PORT'] ?? 5432),
  user: process.env['SQL_POSTGRES_USER'] ?? '',
  password: process.env['SQL_POSTGRES_PASSWORD'] ?? '',
  database: process.env['SQL_POSTGRES_DATABASE'] ?? '',
  schema: process.env['SAMPLE_SCHEMA'] ?? 'nvl_db_down',
};

const attempts = process.env['DATABASE_RETRY_ATTEMPTS'];
const delayMs = process.env['DATABASE_RETRY_DELAY_MS'];

/**
 * `retryAttempts` and `retryDelay` of `TypeOrmModule.forRoot` from `DATABASE_RETRY_ATTEMPTS` and
 * `DATABASE_RETRY_DELAY_MS`; unset, the defaults of `@nestjs/typeorm` hold (10 and 3000 ms).
 * `DATABASE_MANUAL_INITIALIZATION=true` is its `manualInitialization`: the module does not connect.
 */
export const START: {
  retryAttempts?: number;
  retryDelay?: number;
  manualInitialization?: boolean;
} = {
  ...(attempts === undefined ? {} : { retryAttempts: Number(attempts) }),
  ...(delayMs === undefined ? {} : { retryDelay: Number(delayMs) }),
  ...(process.env['DATABASE_MANUAL_INITIALIZATION'] === 'true'
    ? { manualInitialization: true }
    : {}),
};
