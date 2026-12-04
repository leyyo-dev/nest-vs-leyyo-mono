import { Injectable, NotFoundError } from '@leyyo/core';
import type { SaddlePatchDto } from './saddle-patch.dto.ts';
import type { SaddleRecord } from './saddle.record.ts';
import type { NewSaddleDto } from './new-saddle.dto.ts';

/** What the shop does with its saddles, kept in memory. */
@Injectable()
export class SaddleService {
  private readonly _rows = new Map<string, SaddleRecord>([
    ['saddle-1', { id: 'saddle-1', name: 'First saddle', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every saddle. */
  list(): SaddleRecord[] {
    return [...this._rows.values()];
  }

  /** One saddle; a 404 for an id the shop has not. */
  one(id: string): SaddleRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'saddle', id });
    }
    return row;
  }

  /** Adds a saddle under the next id. */
  create(input: NewSaddleDto): SaddleRecord {
    this._lastId += 1;
    const row: SaddleRecord = {
      id: `saddle-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a saddle. */
  update(input: SaddlePatchDto): SaddleRecord {
    const before = this.one(input.saddleId);
    const row: SaddleRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a saddle; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'saddle', id });
    }
  }
}
