import { Injectable } from '@leyyo/core';
import { InjectSql, type SqlBase } from '@leyyo/sql';
import type { BikeFieldsDto, BikeRow } from './bike.dto.ts';

const TABLE = 'nvl_lost_update.bikes';
const COLUMNS = 'id, model, stock, price, version';
/** The columns a client may write; a `PATCH` builds its statement from these names only. */
const WRITABLE = ['model', 'stock', 'price'] as const;

/** The bikes in PostgreSQL, one statement per method. */
@Injectable()
export class BikeRepo {
  @InjectSql()
  private accessor _db!: SqlBase;

  /** A bike; `forUpdate` locks its row until the transaction of the caller ends. */
  async find(id: number, forUpdate = false): Promise<BikeRow | undefined> {
    const { rows } = await this._db.execute<BikeRow>(
      `SELECT ${COLUMNS} FROM ${TABLE} WHERE id = $1${forUpdate ? ' FOR UPDATE' : ''}`,
      [id],
    );
    return rows[0];
  }

  /** Writes every field of a bike. */
  async replace(id: number, bike: BikeFieldsDto): Promise<BikeRow | undefined> {
    const { rows } = await this._db.execute<BikeRow>(
      `UPDATE ${TABLE} SET model = $2, stock = $3, price = $4 WHERE id = $1 RETURNING ${COLUMNS}`,
      [id, bike.model, bike.stock, bike.price],
    );
    return rows[0];
  }

  /** Writes every field of a bike that is still at `version`, and moves the version on. */
  async replaceAt(id: number, version: number, bike: BikeFieldsDto): Promise<BikeRow | undefined> {
    const { rows } = await this._db.execute<BikeRow>(
      `UPDATE ${TABLE} SET model = $3, stock = $4, price = $5, version = version + 1
       WHERE id = $1 AND version = $2 RETURNING ${COLUMNS}`,
      [id, version, bike.model, bike.stock, bike.price],
    );
    return rows[0];
  }

  /** Writes only the given fields of a bike. */
  async patch(id: number, changes: Partial<BikeFieldsDto>): Promise<BikeRow | undefined> {
    const names = WRITABLE.filter((n) => changes[n] !== undefined);
    if (names.length === 0) {
      return this.find(id);
    }
    const sets = names.map((n, index) => `${n} = $${String(index + 2)}`).join(', ');
    const { rows } = await this._db.execute<BikeRow>(
      `UPDATE ${TABLE} SET ${sets} WHERE id = $1 RETURNING ${COLUMNS}`,
      [id, ...names.map((n) => changes[n])],
    );
    return rows[0];
  }

  /** Takes one bike out of the stock in the statement itself. */
  async sellOne(id: number): Promise<BikeRow | undefined> {
    const { rows } = await this._db.execute<BikeRow>(
      `UPDATE ${TABLE} SET stock = stock - 1 WHERE id = $1 RETURNING ${COLUMNS}`,
      [id],
    );
    return rows[0];
  }

  /** Deletes a bike; with `version`, only while it is at that version. Whether a row went. */
  async remove(id: number, version?: number): Promise<boolean> {
    const { affected } = await this._db.execute(
      `DELETE FROM ${TABLE} WHERE id = $1 AND ($2::int IS NULL OR version = $2)`,
      [id, version ?? null],
    );
    return affected > 0;
  }
}
