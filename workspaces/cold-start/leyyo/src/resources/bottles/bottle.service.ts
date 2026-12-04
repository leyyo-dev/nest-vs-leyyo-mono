import { Injectable, NotFoundError } from '@leyyo/core';
import type { BottlePatchDto } from './bottle-patch.dto.ts';
import type { BottleRecord } from './bottle.record.ts';
import type { NewBottleDto } from './new-bottle.dto.ts';

/** What the shop does with its bottles, kept in memory. */
@Injectable()
export class BottleService {
  private readonly _rows = new Map<string, BottleRecord>([
    ['bottle-1', { id: 'bottle-1', name: 'First bottle', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every bottle. */
  list(): BottleRecord[] {
    return [...this._rows.values()];
  }

  /** One bottle; a 404 for an id the shop has not. */
  one(id: string): BottleRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'bottle', id });
    }
    return row;
  }

  /** Adds a bottle under the next id. */
  create(input: NewBottleDto): BottleRecord {
    this._lastId += 1;
    const row: BottleRecord = {
      id: `bottle-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a bottle. */
  update(input: BottlePatchDto): BottleRecord {
    const before = this.one(input.bottleId);
    const row: BottleRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a bottle; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'bottle', id });
    }
  }
}
