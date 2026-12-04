import { Injectable, NotFoundError } from '@leyyo/core';
import type { CrankPatchDto } from './crank-patch.dto.ts';
import type { CrankRecord } from './crank.record.ts';
import type { NewCrankDto } from './new-crank.dto.ts';

/** What the shop does with its cranks, kept in memory. */
@Injectable()
export class CrankService {
  private readonly _rows = new Map<string, CrankRecord>([
    ['crank-1', { id: 'crank-1', name: 'First crank', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every crank. */
  list(): CrankRecord[] {
    return [...this._rows.values()];
  }

  /** One crank; a 404 for an id the shop has not. */
  one(id: string): CrankRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'crank', id });
    }
    return row;
  }

  /** Adds a crank under the next id. */
  create(input: NewCrankDto): CrankRecord {
    this._lastId += 1;
    const row: CrankRecord = {
      id: `crank-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a crank. */
  update(input: CrankPatchDto): CrankRecord {
    const before = this.one(input.crankId);
    const row: CrankRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a crank; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'crank', id });
    }
  }
}
