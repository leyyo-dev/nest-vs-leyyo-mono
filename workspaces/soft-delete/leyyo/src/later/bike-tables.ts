import { Injectable } from '@leyyo/core';
import { InjectSql, type SqlBase } from '@leyyo/sql';
import { SCHEMA } from '../shop/schema.ts';

/** SQL written by hand on the tables of the entity store: the step past the repository. */
@Injectable()
export class BikeTables {
  @InjectSql()
  private accessor _db!: SqlBase;

  /** The SKUs of the stock report, read from the table of the bikes with nothing about the trash. */
  async skus(): Promise<string[]> {
    const { rows } = await this._db.execute<{ sku: string }>(
      `SELECT value->>'sku' AS sku FROM ${SCHEMA}.bikes WHERE value ? 'sku' ORDER BY 1`,
    );
    return rows.map((r) => r.sku);
  }
}
