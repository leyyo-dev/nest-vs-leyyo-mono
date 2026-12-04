import { Injectable, NotFoundError } from '@leyyo/core';
import type { MirrorPatchDto } from './mirror-patch.dto.ts';
import type { MirrorRecord } from './mirror.record.ts';
import type { NewMirrorDto } from './new-mirror.dto.ts';

/** What the shop does with its mirrors, kept in memory. */
@Injectable()
export class MirrorService {
  private readonly _rows = new Map<string, MirrorRecord>([
    ['mirror-1', { id: 'mirror-1', name: 'First mirror', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every mirror. */
  list(): MirrorRecord[] {
    return [...this._rows.values()];
  }

  /** One mirror; a 404 for an id the shop has not. */
  one(id: string): MirrorRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'mirror', id });
    }
    return row;
  }

  /** Adds a mirror under the next id. */
  create(input: NewMirrorDto): MirrorRecord {
    this._lastId += 1;
    const row: MirrorRecord = {
      id: `mirror-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a mirror. */
  update(input: MirrorPatchDto): MirrorRecord {
    const before = this.one(input.mirrorId);
    const row: MirrorRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a mirror; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'mirror', id });
    }
  }
}
