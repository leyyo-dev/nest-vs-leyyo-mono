import { Injectable, NotFoundError } from '@leyyo/core';
import type { DisplayPatchDto } from './display-patch.dto.ts';
import type { DisplayRecord } from './display.record.ts';
import type { NewDisplayDto } from './new-display.dto.ts';

/** What the shop does with its displays, kept in memory. */
@Injectable()
export class DisplayService {
  private readonly _rows = new Map<string, DisplayRecord>([
    ['display-1', { id: 'display-1', name: 'First display', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every display. */
  list(): DisplayRecord[] {
    return [...this._rows.values()];
  }

  /** One display; a 404 for an id the shop has not. */
  one(id: string): DisplayRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'display', id });
    }
    return row;
  }

  /** Adds a display under the next id. */
  create(input: NewDisplayDto): DisplayRecord {
    this._lastId += 1;
    const row: DisplayRecord = {
      id: `display-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a display. */
  update(input: DisplayPatchDto): DisplayRecord {
    const before = this.one(input.displayId);
    const row: DisplayRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a display; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'display', id });
    }
  }
}
