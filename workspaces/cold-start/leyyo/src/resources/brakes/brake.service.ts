import { Injectable, NotFoundError } from '@leyyo/core';
import type { BrakePatchDto } from './brake-patch.dto.ts';
import type { BrakeRecord } from './brake.record.ts';
import type { NewBrakeDto } from './new-brake.dto.ts';

/** What the shop does with its brakes, kept in memory. */
@Injectable()
export class BrakeService {
  private readonly _rows = new Map<string, BrakeRecord>([
    ['brake-1', { id: 'brake-1', name: 'First brake', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every brake. */
  list(): BrakeRecord[] {
    return [...this._rows.values()];
  }

  /** One brake; a 404 for an id the shop has not. */
  one(id: string): BrakeRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'brake', id });
    }
    return row;
  }

  /** Adds a brake under the next id. */
  create(input: NewBrakeDto): BrakeRecord {
    this._lastId += 1;
    const row: BrakeRecord = {
      id: `brake-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a brake. */
  update(input: BrakePatchDto): BrakeRecord {
    const before = this.one(input.brakeId);
    const row: BrakeRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a brake; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'brake', id });
    }
  }
}
