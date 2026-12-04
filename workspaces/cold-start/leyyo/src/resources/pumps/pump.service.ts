import { Injectable, NotFoundError } from '@leyyo/core';
import type { PumpPatchDto } from './pump-patch.dto.ts';
import type { PumpRecord } from './pump.record.ts';
import type { NewPumpDto } from './new-pump.dto.ts';

/** What the shop does with its pumps, kept in memory. */
@Injectable()
export class PumpService {
  private readonly _rows = new Map<string, PumpRecord>([
    ['pump-1', { id: 'pump-1', name: 'First pump', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every pump. */
  list(): PumpRecord[] {
    return [...this._rows.values()];
  }

  /** One pump; a 404 for an id the shop has not. */
  one(id: string): PumpRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'pump', id });
    }
    return row;
  }

  /** Adds a pump under the next id. */
  create(input: NewPumpDto): PumpRecord {
    this._lastId += 1;
    const row: PumpRecord = {
      id: `pump-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a pump. */
  update(input: PumpPatchDto): PumpRecord {
    const before = this.one(input.pumpId);
    const row: PumpRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a pump; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'pump', id });
    }
  }
}
