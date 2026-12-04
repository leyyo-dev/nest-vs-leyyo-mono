import { Injectable, NotFoundError } from '@leyyo/core';
import type { ChargerPatchDto } from './charger-patch.dto.ts';
import type { ChargerRecord } from './charger.record.ts';
import type { NewChargerDto } from './new-charger.dto.ts';

/** What the shop does with its chargers, kept in memory. */
@Injectable()
export class ChargerService {
  private readonly _rows = new Map<string, ChargerRecord>([
    ['charger-1', { id: 'charger-1', name: 'First charger', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every charger. */
  list(): ChargerRecord[] {
    return [...this._rows.values()];
  }

  /** One charger; a 404 for an id the shop has not. */
  one(id: string): ChargerRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'charger', id });
    }
    return row;
  }

  /** Adds a charger under the next id. */
  create(input: NewChargerDto): ChargerRecord {
    this._lastId += 1;
    const row: ChargerRecord = {
      id: `charger-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a charger. */
  update(input: ChargerPatchDto): ChargerRecord {
    const before = this.one(input.chargerId);
    const row: ChargerRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a charger; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'charger', id });
    }
  }
}
