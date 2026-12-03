import { Injectable } from '@leyyo/core';
import { InjectSql, type SqlBase } from '@leyyo/sql';
import type { Bike } from './bike.dto.ts';

/** The bikes in PostgreSQL, as release 2 reads them. */
@Injectable()
export class BikeRepo {
  @InjectSql()
  private accessor _db!: SqlBase;

  /** Every bike, by id. */
  async list(): Promise<readonly Bike[]> {
    const { rows } = await this._db.execute<Bike>(
      'SELECT id, name, price_cents AS "priceCents", currency FROM bikes ORDER BY id',
    );
    return rows;
  }
}
