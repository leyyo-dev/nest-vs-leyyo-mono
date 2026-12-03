import { config, Injectable } from '@leyyo/core';
import { InjectSql, type SqlBase } from '@leyyo/sql';
import { SampleConfig } from './sample.config.ts';

/** A row of the table `bikes`. */
export interface Bike {
  readonly id: number;
  readonly name: string;
}

/** The bikes in PostgreSQL. */
@Injectable()
export class BikeRepo {
  @InjectSql()
  private accessor _db!: SqlBase;

  /** Every bike. */
  async list(): Promise<readonly Bike[]> {
    const { rows } = await this._db.execute<Bike>(
      `SELECT id, name FROM ${config.get(SampleConfig).schema}.bikes ORDER BY id`,
    );
    return rows;
  }

  /** Counts the bikes on a statement that takes two seconds: the request in flight. */
  async countSlowly(): Promise<number> {
    const { rows } = await this._db.execute<{ count: number }>(
      `SELECT count(*)::int AS count FROM ${config.get(SampleConfig).schema}.bikes, pg_sleep(2)`,
    );
    return rows[0]?.count ?? 0;
  }
}
