import { Injectable, NotFoundError } from '@leyyo/core';
import type { LockPatchDto } from './lock-patch.dto.ts';
import type { LockRecord } from './lock.record.ts';
import type { NewLockDto } from './new-lock.dto.ts';

/** What the shop does with its locks, kept in memory. */
@Injectable()
export class LockService {
  private readonly _rows = new Map<string, LockRecord>([
    ['lock-1', { id: 'lock-1', name: 'First lock', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every lock. */
  list(): LockRecord[] {
    return [...this._rows.values()];
  }

  /** One lock; a 404 for an id the shop has not. */
  one(id: string): LockRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'lock', id });
    }
    return row;
  }

  /** Adds a lock under the next id. */
  create(input: NewLockDto): LockRecord {
    this._lastId += 1;
    const row: LockRecord = {
      id: `lock-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a lock. */
  update(input: LockPatchDto): LockRecord {
    const before = this.one(input.lockId);
    const row: LockRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a lock; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'lock', id });
    }
  }
}
