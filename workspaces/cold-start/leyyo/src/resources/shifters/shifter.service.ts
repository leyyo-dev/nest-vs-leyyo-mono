import { Injectable, NotFoundError } from '@leyyo/core';
import type { ShifterPatchDto } from './shifter-patch.dto.ts';
import type { ShifterRecord } from './shifter.record.ts';
import type { NewShifterDto } from './new-shifter.dto.ts';

/** What the shop does with its shifters, kept in memory. */
@Injectable()
export class ShifterService {
  private readonly _rows = new Map<string, ShifterRecord>([
    ['shifter-1', { id: 'shifter-1', name: 'First shifter', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every shifter. */
  list(): ShifterRecord[] {
    return [...this._rows.values()];
  }

  /** One shifter; a 404 for an id the shop has not. */
  one(id: string): ShifterRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'shifter', id });
    }
    return row;
  }

  /** Adds a shifter under the next id. */
  create(input: NewShifterDto): ShifterRecord {
    this._lastId += 1;
    const row: ShifterRecord = {
      id: `shifter-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a shifter. */
  update(input: ShifterPatchDto): ShifterRecord {
    const before = this.one(input.shifterId);
    const row: ShifterRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a shifter; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'shifter', id });
    }
  }
}
