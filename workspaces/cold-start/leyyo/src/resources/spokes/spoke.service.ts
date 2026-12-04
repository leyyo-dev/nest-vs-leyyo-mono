import { Injectable, NotFoundError } from '@leyyo/core';
import type { SpokePatchDto } from './spoke-patch.dto.ts';
import type { SpokeRecord } from './spoke.record.ts';
import type { NewSpokeDto } from './new-spoke.dto.ts';

/** What the shop does with its spokes, kept in memory. */
@Injectable()
export class SpokeService {
  private readonly _rows = new Map<string, SpokeRecord>([
    ['spoke-1', { id: 'spoke-1', name: 'First spoke', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every spoke. */
  list(): SpokeRecord[] {
    return [...this._rows.values()];
  }

  /** One spoke; a 404 for an id the shop has not. */
  one(id: string): SpokeRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'spoke', id });
    }
    return row;
  }

  /** Adds a spoke under the next id. */
  create(input: NewSpokeDto): SpokeRecord {
    this._lastId += 1;
    const row: SpokeRecord = {
      id: `spoke-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a spoke. */
  update(input: SpokePatchDto): SpokeRecord {
    const before = this.one(input.spokeId);
    const row: SpokeRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a spoke; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'spoke', id });
    }
  }
}
