import { Injectable, NotFoundError } from '@leyyo/core';
import type { BellPatchDto } from './bell-patch.dto.ts';
import type { BellRecord } from './bell.record.ts';
import type { NewBellDto } from './new-bell.dto.ts';

/** What the shop does with its bells, kept in memory. */
@Injectable()
export class BellService {
  private readonly _rows = new Map<string, BellRecord>([
    ['bell-1', { id: 'bell-1', name: 'First bell', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every bell. */
  list(): BellRecord[] {
    return [...this._rows.values()];
  }

  /** One bell; a 404 for an id the shop has not. */
  one(id: string): BellRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'bell', id });
    }
    return row;
  }

  /** Adds a bell under the next id. */
  create(input: NewBellDto): BellRecord {
    this._lastId += 1;
    const row: BellRecord = {
      id: `bell-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a bell. */
  update(input: BellPatchDto): BellRecord {
    const before = this.one(input.bellId);
    const row: BellRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a bell; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'bell', id });
    }
  }
}
