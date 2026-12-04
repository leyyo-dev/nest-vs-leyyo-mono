import { Injectable, NotFoundError } from '@leyyo/core';
import type { StemPatchDto } from './stem-patch.dto.ts';
import type { StemRecord } from './stem.record.ts';
import type { NewStemDto } from './new-stem.dto.ts';

/** What the shop does with its stems, kept in memory. */
@Injectable()
export class StemService {
  private readonly _rows = new Map<string, StemRecord>([
    ['stem-1', { id: 'stem-1', name: 'First stem', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every stem. */
  list(): StemRecord[] {
    return [...this._rows.values()];
  }

  /** One stem; a 404 for an id the shop has not. */
  one(id: string): StemRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'stem', id });
    }
    return row;
  }

  /** Adds a stem under the next id. */
  create(input: NewStemDto): StemRecord {
    this._lastId += 1;
    const row: StemRecord = {
      id: `stem-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a stem. */
  update(input: StemPatchDto): StemRecord {
    const before = this.one(input.stemId);
    const row: StemRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a stem; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'stem', id });
    }
  }
}
