import { Injectable, NotFoundError } from '@leyyo/core';
import type { JerseyPatchDto } from './jersey-patch.dto.ts';
import type { JerseyRecord } from './jersey.record.ts';
import type { NewJerseyDto } from './new-jersey.dto.ts';

/** What the shop does with its jerseys, kept in memory. */
@Injectable()
export class JerseyService {
  private readonly _rows = new Map<string, JerseyRecord>([
    ['jersey-1', { id: 'jersey-1', name: 'First jersey', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every jersey. */
  list(): JerseyRecord[] {
    return [...this._rows.values()];
  }

  /** One jersey; a 404 for an id the shop has not. */
  one(id: string): JerseyRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'jersey', id });
    }
    return row;
  }

  /** Adds a jersey under the next id. */
  create(input: NewJerseyDto): JerseyRecord {
    this._lastId += 1;
    const row: JerseyRecord = {
      id: `jersey-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a jersey. */
  update(input: JerseyPatchDto): JerseyRecord {
    const before = this.one(input.jerseyId);
    const row: JerseyRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a jersey; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'jersey', id });
    }
  }
}
