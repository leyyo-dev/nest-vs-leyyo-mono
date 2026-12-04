import { Injectable, NotFoundError } from '@leyyo/core';
import type { LightPatchDto } from './light-patch.dto.ts';
import type { LightRecord } from './light.record.ts';
import type { NewLightDto } from './new-light.dto.ts';

/** What the shop does with its lights, kept in memory. */
@Injectable()
export class LightService {
  private readonly _rows = new Map<string, LightRecord>([
    ['light-1', { id: 'light-1', name: 'First light', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every light. */
  list(): LightRecord[] {
    return [...this._rows.values()];
  }

  /** One light; a 404 for an id the shop has not. */
  one(id: string): LightRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'light', id });
    }
    return row;
  }

  /** Adds a light under the next id. */
  create(input: NewLightDto): LightRecord {
    this._lastId += 1;
    const row: LightRecord = {
      id: `light-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a light. */
  update(input: LightPatchDto): LightRecord {
    const before = this.one(input.lightId);
    const row: LightRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a light; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'light', id });
    }
  }
}
