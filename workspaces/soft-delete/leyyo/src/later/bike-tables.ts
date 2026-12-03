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

  /** The bikes in the trash with who moved them there and when: the repository has no such list. */
  async trash(): Promise<unknown[]> {
    const { rows } = await this._db.execute<{ item: unknown }>(
      `SELECT jsonb_build_object('id', b.value->'id', 'sku', b.value->'sku',
              'deletedAt', t.value->'createdAt', 'deletedBy', t.value->'createdBy') AS item
         FROM ${SCHEMA}.bikes b
         JOIN ${SCHEMA}.trashes t ON t.value->>'id' = b.value->>'_trashId'
        ORDER BY t.value->>'createdAt'`,
    );
    return rows.map((r) => r.item);
  }
}
