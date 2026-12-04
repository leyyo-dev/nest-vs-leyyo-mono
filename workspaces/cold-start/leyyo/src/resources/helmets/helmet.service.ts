import { Injectable, NotFoundError } from '@leyyo/core';
import type { HelmetPatchDto } from './helmet-patch.dto.ts';
import type { HelmetRecord } from './helmet.record.ts';
import type { NewHelmetDto } from './new-helmet.dto.ts';

/** What the shop does with its helmets, kept in memory. */
@Injectable()
export class HelmetService {
  private readonly _rows = new Map<string, HelmetRecord>([
    ['helmet-1', { id: 'helmet-1', name: 'First helmet', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every helmet. */
  list(): HelmetRecord[] {
    return [...this._rows.values()];
  }

  /** One helmet; a 404 for an id the shop has not. */
  one(id: string): HelmetRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'helmet', id });
    }
    return row;
  }

  /** Adds a helmet under the next id. */
  create(input: NewHelmetDto): HelmetRecord {
    this._lastId += 1;
    const row: HelmetRecord = {
      id: `helmet-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a helmet. */
  update(input: HelmetPatchDto): HelmetRecord {
    const before = this.one(input.helmetId);
    const row: HelmetRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a helmet; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'helmet', id });
    }
  }
}
