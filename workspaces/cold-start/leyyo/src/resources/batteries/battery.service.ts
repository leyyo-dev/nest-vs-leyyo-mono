import { Injectable, NotFoundError } from '@leyyo/core';
import type { BatteryPatchDto } from './battery-patch.dto.ts';
import type { BatteryRecord } from './battery.record.ts';
import type { NewBatteryDto } from './new-battery.dto.ts';

/** What the shop does with its batteries, kept in memory. */
@Injectable()
export class BatteryService {
  private readonly _rows = new Map<string, BatteryRecord>([
    ['battery-1', { id: 'battery-1', name: 'First battery', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every battery. */
  list(): BatteryRecord[] {
    return [...this._rows.values()];
  }

  /** One battery; a 404 for an id the shop has not. */
  one(id: string): BatteryRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'battery', id });
    }
    return row;
  }

  /** Adds a battery under the next id. */
  create(input: NewBatteryDto): BatteryRecord {
    this._lastId += 1;
    const row: BatteryRecord = {
      id: `battery-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a battery. */
  update(input: BatteryPatchDto): BatteryRecord {
    const before = this.one(input.batteryId);
    const row: BatteryRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a battery; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'battery', id });
    }
  }
}
