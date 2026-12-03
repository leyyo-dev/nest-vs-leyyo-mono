import { OutboxStorage } from '@nestjs/outbox';
import { fromTypeOrm, PostgresOutboxStore } from '@nestjs/outbox/postgres';
import { DataSource } from 'typeorm';
import { ENV } from './env.ts';

/**
 * The store of the outbox on the application's PostgreSQL, in `OUTBOX_SCHEMA`; it makes its tables
 * at the start (`migrate: true`), since every run of the suite has a schema of its own.
 */
export const OUTBOX_STORE = {
  provide: PostgresOutboxStore,
  inject: [DataSource, OutboxStorage],
  /** Builds the store on the connection of TypeORM. */
  useFactory: (dataSource: DataSource, storage: OutboxStorage): PostgresOutboxStore =>
    new PostgresOutboxStore(
      { executor: fromTypeOrm(dataSource), schema: ENV.outboxSchema, migrate: true },
      storage,
    ),
};
