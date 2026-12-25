import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import {
  IdempotencyStorage,
  type IdempotencyAcquireResult,
  type IdempotencyStore,
  type IdempotencyStoredPayload,
} from '@nestjs/idempotency';
import { createHash } from 'node:crypto';
import pg from 'pg';

/** A row of the table: a lock while `owner` is set, a completed record once `response` is. */
interface Row {
  owner: string | null;
  fingerprint: string;
  response: string | null;
}

/** The primary key of a key: its SHA-256, since a key may be longer than a b-tree entry. */
const idOf = (key: string): string => createHash('sha256').update(key).digest('hex');

/**
 * The store of `IdempotencyStore`'s contract on PostgreSQL, written by the application as the
 * package asks (it ships only the in-memory store): the key under its SHA-256 and the answer as text
 * (a `\u0000` is no `jsonb`), as the contract suite of `@nestjs/idempotency/testing` asked; one atomic `INSERT ... ON CONFLICT` that takes
 * a free or expired key, and a compare-and-set on `owner` for the other three. Times are the
 * database's clock, so every pod ends a lock at the same moment. The table is made at the start
 * here; a service would make it in a migration.
 */
@Injectable()
export class PostgresIdempotencyStore implements IdempotencyStore, OnModuleInit, OnModuleDestroy {
  private readonly pool = new pg.Pool({
    host: process.env['SQL_POSTGRES_HOST'],
    port: Number(process.env['SQL_POSTGRES_PORT']),
    user: process.env['SQL_POSTGRES_USER'],
    password: process.env['SQL_POSTGRES_PASSWORD'],
    database: process.env['SQL_POSTGRES_DATABASE'],
  });

  /** Registers itself as the store of the module, as the package's JSDoc shows. */
  constructor(storage: IdempotencyStorage) {
    storage.registerSource(this);
  }

  /** Makes the table, if it is not there. */
  async onModuleInit(): Promise<void> {
    await this.pool.query(
      `CREATE TABLE IF NOT EXISTS idempotency_records (
         id text PRIMARY KEY, owner text, fingerprint text NOT NULL, response text,
         expires_at timestamptz NOT NULL)`,
    );
  }

  /** Closes the pool. */
  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }

  /** Takes a free or expired key in one statement, else answers what holds it. */
  async acquire(
    key: string,
    owner: string,
    fingerprint: string,
    lockTtl: number,
  ): Promise<IdempotencyAcquireResult> {
    const taken = await this.pool.query(
      `INSERT INTO idempotency_records (id, owner, fingerprint, response, expires_at)
       VALUES ($1, $2, $3, NULL, now() + $4::bigint * interval '1 millisecond')
       ON CONFLICT (id) DO UPDATE SET owner = excluded.owner, fingerprint = excluded.fingerprint,
         response = NULL, expires_at = excluded.expires_at
       WHERE idempotency_records.expires_at <= now()
       RETURNING id`,
      [idOf(key), owner, fingerprint, lockTtl],
    );
    if (taken.rowCount === 1) {
      return { state: 'acquired' };
    }
    const found = await this.pool.query<Row>(
      `SELECT owner, fingerprint, response FROM idempotency_records
       WHERE id = $1 AND expires_at > now()`,
      [idOf(key)],
    );
    const row = found.rows[0];
    if (row === undefined) {
      // It ended between the two statements: try to take it again.
      return this.acquire(key, owner, fingerprint, lockTtl);
    }
    return row.owner !== null || row.response === null
      ? { state: 'in-flight', fingerprint: row.fingerprint }
      : {
          state: 'completed',
          fingerprint: row.fingerprint,
          response: JSON.parse(row.response) as IdempotencyStoredPayload,
        };
  }

  /** The lock of `owner` becomes the record, if it still holds it. */
  async complete(
    key: string,
    owner: string,
    response: IdempotencyStoredPayload,
    ttl: number,
  ): Promise<boolean> {
    const done = await this.pool.query(
      `UPDATE idempotency_records SET owner = NULL, response = $3,
         expires_at = now() + $4::bigint * interval '1 millisecond'
       WHERE id = $1 AND owner = $2 AND expires_at > now()`,
      [idOf(key), owner, JSON.stringify(response), ttl],
    );
    return done.rowCount === 1;
  }

  /** Deletes the lock of `owner`, if it still holds it. */
  async release(key: string, owner: string): Promise<boolean> {
    const done = await this.pool.query(
      `DELETE FROM idempotency_records WHERE id = $1 AND owner = $2 AND expires_at > now()`,
      [idOf(key), owner],
    );
    return done.rowCount === 1;
  }

  /** Renews the lock of `owner`, if it still holds it. */
  async extend(key: string, owner: string, lockTtl: number): Promise<boolean> {
    const done = await this.pool.query(
      `UPDATE idempotency_records SET expires_at = now() + $3::bigint * interval '1 millisecond'
       WHERE id = $1 AND owner = $2 AND expires_at > now()`,
      [idOf(key), owner, lockTtl],
    );
    return done.rowCount === 1;
  }
}
