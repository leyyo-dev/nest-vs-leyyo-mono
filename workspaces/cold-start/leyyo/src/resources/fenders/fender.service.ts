import { Injectable, NotFoundError } from '@leyyo/core';
import type { FenderPatchDto } from './fender-patch.dto.ts';
import type { FenderRecord } from './fender.record.ts';
import type { NewFenderDto } from './new-fender.dto.ts';

/** What the shop does with its fenders, kept in memory. */
@Injectable()
export class FenderService {
  private readonly _rows = new Map<string, FenderRecord>([
    ['fender-1', { id: 'fender-1', name: 'First fender', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every fender. */
  list(): FenderRecord[] {
    return [...this._rows.values()];
  }

  /** One fender; a 404 for an id the shop has not. */
  one(id: string): FenderRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'fender', id });
    }
    return row;
  }

  /** Adds a fender under the next id. */
  create(input: NewFenderDto): FenderRecord {
    this._lastId += 1;
    const row: FenderRecord = {
      id: `fender-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a fender. */
  update(input: FenderPatchDto): FenderRecord {
    const before = this.one(input.fenderId);
    const row: FenderRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a fender; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'fender', id });
    }
  }
}
