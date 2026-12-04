import { Injectable, NotFoundError } from '@leyyo/core';
import type { GripPatchDto } from './grip-patch.dto.ts';
import type { GripRecord } from './grip.record.ts';
import type { NewGripDto } from './new-grip.dto.ts';

/** What the shop does with its grips, kept in memory. */
@Injectable()
export class GripService {
  private readonly _rows = new Map<string, GripRecord>([
    ['grip-1', { id: 'grip-1', name: 'First grip', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every grip. */
  list(): GripRecord[] {
    return [...this._rows.values()];
  }

  /** One grip; a 404 for an id the shop has not. */
  one(id: string): GripRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'grip', id });
    }
    return row;
  }

  /** Adds a grip under the next id. */
  create(input: NewGripDto): GripRecord {
    this._lastId += 1;
    const row: GripRecord = {
      id: `grip-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a grip. */
  update(input: GripPatchDto): GripRecord {
    const before = this.one(input.gripId);
    const row: GripRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a grip; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'grip', id });
    }
  }
}
