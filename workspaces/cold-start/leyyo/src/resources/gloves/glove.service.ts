import { Injectable, NotFoundError } from '@leyyo/core';
import type { GlovePatchDto } from './glove-patch.dto.ts';
import type { GloveRecord } from './glove.record.ts';
import type { NewGloveDto } from './new-glove.dto.ts';

/** What the shop does with its gloves, kept in memory. */
@Injectable()
export class GloveService {
  private readonly _rows = new Map<string, GloveRecord>([
    ['glove-1', { id: 'glove-1', name: 'First glove', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every glove. */
  list(): GloveRecord[] {
    return [...this._rows.values()];
  }

  /** One glove; a 404 for an id the shop has not. */
  one(id: string): GloveRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'glove', id });
    }
    return row;
  }

  /** Adds a glove under the next id. */
  create(input: NewGloveDto): GloveRecord {
    this._lastId += 1;
    const row: GloveRecord = {
      id: `glove-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a glove. */
  update(input: GlovePatchDto): GloveRecord {
    const before = this.one(input.gloveId);
    const row: GloveRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a glove; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'glove', id });
    }
  }
}
