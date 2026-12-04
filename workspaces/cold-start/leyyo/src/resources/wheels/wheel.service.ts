import { Injectable, NotFoundError } from '@leyyo/core';
import type { WheelPatchDto } from './wheel-patch.dto.ts';
import type { WheelRecord } from './wheel.record.ts';
import type { NewWheelDto } from './new-wheel.dto.ts';

/** What the shop does with its wheels, kept in memory. */
@Injectable()
export class WheelService {
  private readonly _rows = new Map<string, WheelRecord>([
    ['wheel-1', { id: 'wheel-1', name: 'First wheel', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every wheel. */
  list(): WheelRecord[] {
    return [...this._rows.values()];
  }

  /** One wheel; a 404 for an id the shop has not. */
  one(id: string): WheelRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'wheel', id });
    }
    return row;
  }

  /** Adds a wheel under the next id. */
  create(input: NewWheelDto): WheelRecord {
    this._lastId += 1;
    const row: WheelRecord = {
      id: `wheel-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a wheel. */
  update(input: WheelPatchDto): WheelRecord {
    const before = this.one(input.wheelId);
    const row: WheelRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a wheel; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'wheel', id });
    }
  }
}
