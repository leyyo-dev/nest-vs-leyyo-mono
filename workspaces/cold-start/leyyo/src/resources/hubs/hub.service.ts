import { Injectable, NotFoundError } from '@leyyo/core';
import type { HubPatchDto } from './hub-patch.dto.ts';
import type { HubRecord } from './hub.record.ts';
import type { NewHubDto } from './new-hub.dto.ts';

/** What the shop does with its hubs, kept in memory. */
@Injectable()
export class HubService {
  private readonly _rows = new Map<string, HubRecord>([
    ['hub-1', { id: 'hub-1', name: 'First hub', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every hub. */
  list(): HubRecord[] {
    return [...this._rows.values()];
  }

  /** One hub; a 404 for an id the shop has not. */
  one(id: string): HubRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'hub', id });
    }
    return row;
  }

  /** Adds a hub under the next id. */
  create(input: NewHubDto): HubRecord {
    this._lastId += 1;
    const row: HubRecord = {
      id: `hub-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a hub. */
  update(input: HubPatchDto): HubRecord {
    const before = this.one(input.hubId);
    const row: HubRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a hub; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'hub', id });
    }
  }
}
