import { Injectable, NotFoundError } from '@leyyo/core';
import type { RackPatchDto } from './rack-patch.dto.ts';
import type { RackRecord } from './rack.record.ts';
import type { NewRackDto } from './new-rack.dto.ts';

/** What the shop does with its racks, kept in memory. */
@Injectable()
export class RackService {
  private readonly _rows = new Map<string, RackRecord>([
    ['rack-1', { id: 'rack-1', name: 'First rack', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every rack. */
  list(): RackRecord[] {
    return [...this._rows.values()];
  }

  /** One rack; a 404 for an id the shop has not. */
  one(id: string): RackRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'rack', id });
    }
    return row;
  }

  /** Adds a rack under the next id. */
  create(input: NewRackDto): RackRecord {
    this._lastId += 1;
    const row: RackRecord = {
      id: `rack-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a rack. */
  update(input: RackPatchDto): RackRecord {
    const before = this.one(input.rackId);
    const row: RackRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a rack; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'rack', id });
    }
  }
}
