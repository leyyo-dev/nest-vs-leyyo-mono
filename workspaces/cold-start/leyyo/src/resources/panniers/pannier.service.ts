import { Injectable, NotFoundError } from '@leyyo/core';
import type { PannierPatchDto } from './pannier-patch.dto.ts';
import type { PannierRecord } from './pannier.record.ts';
import type { NewPannierDto } from './new-pannier.dto.ts';

/** What the shop does with its panniers, kept in memory. */
@Injectable()
export class PannierService {
  private readonly _rows = new Map<string, PannierRecord>([
    ['pannier-1', { id: 'pannier-1', name: 'First pannier', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every pannier. */
  list(): PannierRecord[] {
    return [...this._rows.values()];
  }

  /** One pannier; a 404 for an id the shop has not. */
  one(id: string): PannierRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'pannier', id });
    }
    return row;
  }

  /** Adds a pannier under the next id. */
  create(input: NewPannierDto): PannierRecord {
    this._lastId += 1;
    const row: PannierRecord = {
      id: `pannier-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a pannier. */
  update(input: PannierPatchDto): PannierRecord {
    const before = this.one(input.pannierId);
    const row: PannierRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a pannier; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'pannier', id });
    }
  }
}
