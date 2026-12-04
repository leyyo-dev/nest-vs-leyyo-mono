import { Injectable, NotFoundError } from '@leyyo/core';
import type { TubePatchDto } from './tube-patch.dto.ts';
import type { TubeRecord } from './tube.record.ts';
import type { NewTubeDto } from './new-tube.dto.ts';

/** What the shop does with its tubes, kept in memory. */
@Injectable()
export class TubeService {
  private readonly _rows = new Map<string, TubeRecord>([
    ['tube-1', { id: 'tube-1', name: 'First tube', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every tube. */
  list(): TubeRecord[] {
    return [...this._rows.values()];
  }

  /** One tube; a 404 for an id the shop has not. */
  one(id: string): TubeRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'tube', id });
    }
    return row;
  }

  /** Adds a tube under the next id. */
  create(input: NewTubeDto): TubeRecord {
    this._lastId += 1;
    const row: TubeRecord = {
      id: `tube-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a tube. */
  update(input: TubePatchDto): TubeRecord {
    const before = this.one(input.tubeId);
    const row: TubeRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a tube; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'tube', id });
    }
  }
}
