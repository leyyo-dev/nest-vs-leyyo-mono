import { Injectable, NotFoundError } from '@leyyo/core';
import type { ForkPatchDto } from './fork-patch.dto.ts';
import type { ForkRecord } from './fork.record.ts';
import type { NewForkDto } from './new-fork.dto.ts';

/** What the shop does with its forks, kept in memory. */
@Injectable()
export class ForkService {
  private readonly _rows = new Map<string, ForkRecord>([
    ['fork-1', { id: 'fork-1', name: 'First fork', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every fork. */
  list(): ForkRecord[] {
    return [...this._rows.values()];
  }

  /** One fork; a 404 for an id the shop has not. */
  one(id: string): ForkRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'fork', id });
    }
    return row;
  }

  /** Adds a fork under the next id. */
  create(input: NewForkDto): ForkRecord {
    this._lastId += 1;
    const row: ForkRecord = {
      id: `fork-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a fork. */
  update(input: ForkPatchDto): ForkRecord {
    const before = this.one(input.forkId);
    const row: ForkRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a fork; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'fork', id });
    }
  }
}
