import { Injectable, NotFoundError } from '@leyyo/core';
import type { RimPatchDto } from './rim-patch.dto.ts';
import type { RimRecord } from './rim.record.ts';
import type { NewRimDto } from './new-rim.dto.ts';

/** What the shop does with its rims, kept in memory. */
@Injectable()
export class RimService {
  private readonly _rows = new Map<string, RimRecord>([
    ['rim-1', { id: 'rim-1', name: 'First rim', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every rim. */
  list(): RimRecord[] {
    return [...this._rows.values()];
  }

  /** One rim; a 404 for an id the shop has not. */
  one(id: string): RimRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'rim', id });
    }
    return row;
  }

  /** Adds a rim under the next id. */
  create(input: NewRimDto): RimRecord {
    this._lastId += 1;
    const row: RimRecord = {
      id: `rim-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a rim. */
  update(input: RimPatchDto): RimRecord {
    const before = this.one(input.rimId);
    const row: RimRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a rim; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'rim', id });
    }
  }
}
