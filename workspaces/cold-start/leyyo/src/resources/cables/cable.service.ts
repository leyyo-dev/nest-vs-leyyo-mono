import { Injectable, NotFoundError } from '@leyyo/core';
import type { CablePatchDto } from './cable-patch.dto.ts';
import type { CableRecord } from './cable.record.ts';
import type { NewCableDto } from './new-cable.dto.ts';

/** What the shop does with its cables, kept in memory. */
@Injectable()
export class CableService {
  private readonly _rows = new Map<string, CableRecord>([
    ['cable-1', { id: 'cable-1', name: 'First cable', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every cable. */
  list(): CableRecord[] {
    return [...this._rows.values()];
  }

  /** One cable; a 404 for an id the shop has not. */
  one(id: string): CableRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'cable', id });
    }
    return row;
  }

  /** Adds a cable under the next id. */
  create(input: NewCableDto): CableRecord {
    this._lastId += 1;
    const row: CableRecord = {
      id: `cable-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a cable. */
  update(input: CablePatchDto): CableRecord {
    const before = this.one(input.cableId);
    const row: CableRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a cable; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'cable', id });
    }
  }
}
