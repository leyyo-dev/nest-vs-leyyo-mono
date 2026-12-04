import { Injectable, NotFoundError } from '@leyyo/core';
import type { KickstandPatchDto } from './kickstand-patch.dto.ts';
import type { KickstandRecord } from './kickstand.record.ts';
import type { NewKickstandDto } from './new-kickstand.dto.ts';

/** What the shop does with its kickstands, kept in memory. */
@Injectable()
export class KickstandService {
  private readonly _rows = new Map<string, KickstandRecord>([
    ['kickstand-1', { id: 'kickstand-1', name: 'First kickstand', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every kickstand. */
  list(): KickstandRecord[] {
    return [...this._rows.values()];
  }

  /** One kickstand; a 404 for an id the shop has not. */
  one(id: string): KickstandRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'kickstand', id });
    }
    return row;
  }

  /** Adds a kickstand under the next id. */
  create(input: NewKickstandDto): KickstandRecord {
    this._lastId += 1;
    const row: KickstandRecord = {
      id: `kickstand-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a kickstand. */
  update(input: KickstandPatchDto): KickstandRecord {
    const before = this.one(input.kickstandId);
    const row: KickstandRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a kickstand; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'kickstand', id });
    }
  }
}
