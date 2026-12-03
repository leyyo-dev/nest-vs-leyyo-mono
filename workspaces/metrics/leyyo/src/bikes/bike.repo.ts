import { cache } from '@leyyo/cache';
import { config, Injectable } from '@leyyo/core';
import { InjectSql, type SqlBase } from '@leyyo/sql';
import { SampleConfig } from '../shop/sample.config.ts';
import type { Bike } from './bike.dto.ts';

const TTL_SECONDS = 60;

/** The bikes in PostgreSQL, read through the Redis cache. */
@Injectable()
export class BikeRepo {
  @InjectSql()
  private accessor _db!: SqlBase;

  /** A bike from the cache, else from the table (and then cached); `undefined` when missing. */
  async find(id: number): Promise<Bike | undefined> {
    const main = cache.get('main');
    const cached = await main.get(`bike:${String(id)}`);
    if (cached !== undefined) {
      return JSON.parse(cached) as Bike;
    }
    const { rows } = await this._db.execute<Bike>(
      `SELECT id, name FROM ${config.get(SampleConfig).schema}.bikes WHERE id = $1`,
      [id],
    );
    const bike = rows[0];
    if (bike !== undefined) {
      await main.set(`bike:${String(id)}`, JSON.stringify(bike), TTL_SECONDS);
    }
    return bike;
  }

  /** The number of bikes. */
  async count(): Promise<number> {
    const { rows } = await this._db.execute<{ count: number }>(
      `SELECT count(*)::int AS count FROM ${config.get(SampleConfig).schema}.bikes`,
    );
    return rows[0]?.count ?? 0;
  }
}
