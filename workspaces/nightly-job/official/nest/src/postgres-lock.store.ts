import { Injectable } from '@nestjs/common';
import { LocksStorage, type LockAcquireResult, type LockStore } from '@nestjs/locks';
import { DataSource } from 'typeorm';
import { SAMPLE } from './sample.ts';

/**
 * The lock store in PostgreSQL that the application writes, as the `LockStore` contract of
 * `@nestjs/locks` describes it: the package has no store but the one in memory. One row per key,
 * never deleted, so its `token` only grows (the fencing token); a released lock is a row whose
 * `expires_at` is `-infinity`. Every expiry is measured on the clock of the database
 * (`clock_timestamp()`), every write is one statement, and the row lock of `ON CONFLICT ... DO
 * UPDATE ... WHERE` lets one of any number of concurrent callers take a free or expired key. The
 * table (`key text PRIMARY KEY, owner text, token bigint, expires_at timestamptz`) comes from a
 * migration; here the suite makes it.
 */
@Injectable()
export class PostgresLockStore implements LockStore {
  constructor(
    private readonly dataSource: DataSource,
    storage: LocksStorage,
  ) {
    storage.registerSource(this);
  }

  async acquire(key: string, owner: string, ttl: number): Promise<LockAcquireResult> {
    const rows: { token: string }[] = await this.dataSource.query(
      `INSERT INTO ${SAMPLE.locks} AS l (key, owner, token, expires_at)
         VALUES ($1, $2, 1, clock_timestamp() + make_interval(secs => $3::double precision / 1000))
       ON CONFLICT (key) DO UPDATE
         SET owner = EXCLUDED.owner, token = l.token + 1, expires_at = EXCLUDED.expires_at
         WHERE l.expires_at <= clock_timestamp()
       RETURNING token`,
      [key, owner, ttl],
    );
    const [row] = rows;
    return row === undefined
      ? { acquired: false }
      : { acquired: true, fencingToken: Number(row.token) };
  }

  async renew(key: string, owner: string, ttl: number): Promise<boolean> {
    return this._changed(
      `UPDATE ${SAMPLE.locks}
          SET expires_at = clock_timestamp() + make_interval(secs => $3::double precision / 1000)
        WHERE key = $1 AND owner = $2 AND expires_at > clock_timestamp() RETURNING 1`,
      [key, owner, ttl],
    );
  }

  async release(key: string, owner: string): Promise<boolean> {
    return this._changed(
      `UPDATE ${SAMPLE.locks} SET expires_at = '-infinity'
        WHERE key = $1 AND owner = $2 AND expires_at > clock_timestamp() RETURNING 1`,
      [key, owner],
    );
  }

  /**
   * Whether the compare-and-set wrote a row. On PostgreSQL TypeORM answers an `UPDATE` with
   * `[rows, count]`, not with the rows: reading `.length` of that answer is always 2, a store
   * that renews and releases every lock (the contract of nvl-t1067 found it).
   */
  private async _changed(sql: string, params: unknown[]): Promise<boolean> {
    const result: [unknown[], number] = await this.dataSource.query(sql, params);
    return result[1] > 0;
  }
}
