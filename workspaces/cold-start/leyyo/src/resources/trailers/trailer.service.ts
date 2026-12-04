import { Injectable, NotFoundError } from '@leyyo/core';
import type { TrailerPatchDto } from './trailer-patch.dto.ts';
import type { TrailerRecord } from './trailer.record.ts';
import type { NewTrailerDto } from './new-trailer.dto.ts';

/** What the shop does with its trailers, kept in memory. */
@Injectable()
export class TrailerService {
  private readonly _rows = new Map<string, TrailerRecord>([
    ['trailer-1', { id: 'trailer-1', name: 'First trailer', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every trailer. */
  list(): TrailerRecord[] {
    return [...this._rows.values()];
  }

  /** One trailer; a 404 for an id the shop has not. */
  one(id: string): TrailerRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'trailer', id });
    }
    return row;
  }

  /** Adds a trailer under the next id. */
  create(input: NewTrailerDto): TrailerRecord {
    this._lastId += 1;
    const row: TrailerRecord = {
      id: `trailer-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a trailer. */
  update(input: TrailerPatchDto): TrailerRecord {
    const before = this.one(input.trailerId);
    const row: TrailerRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a trailer; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'trailer', id });
    }
  }
}
