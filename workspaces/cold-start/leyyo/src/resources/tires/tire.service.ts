import { Injectable, NotFoundError } from '@leyyo/core';
import type { TirePatchDto } from './tire-patch.dto.ts';
import type { TireRecord } from './tire.record.ts';
import type { NewTireDto } from './new-tire.dto.ts';

/** What the shop does with its tires, kept in memory. */
@Injectable()
export class TireService {
  private readonly _rows = new Map<string, TireRecord>([
    ['tire-1', { id: 'tire-1', name: 'First tire', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every tire. */
  list(): TireRecord[] {
    return [...this._rows.values()];
  }

  /** One tire; a 404 for an id the shop has not. */
  one(id: string): TireRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'tire', id });
    }
    return row;
  }

  /** Adds a tire under the next id. */
  create(input: NewTireDto): TireRecord {
    this._lastId += 1;
    const row: TireRecord = {
      id: `tire-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a tire. */
  update(input: TirePatchDto): TireRecord {
    const before = this.one(input.tireId);
    const row: TireRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a tire; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'tire', id });
    }
  }
}
