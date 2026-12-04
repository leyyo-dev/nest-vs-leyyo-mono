import { Injectable, NotFoundError } from '@leyyo/core';
import type { PedalPatchDto } from './pedal-patch.dto.ts';
import type { PedalRecord } from './pedal.record.ts';
import type { NewPedalDto } from './new-pedal.dto.ts';

/** What the shop does with its pedals, kept in memory. */
@Injectable()
export class PedalService {
  private readonly _rows = new Map<string, PedalRecord>([
    ['pedal-1', { id: 'pedal-1', name: 'First pedal', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every pedal. */
  list(): PedalRecord[] {
    return [...this._rows.values()];
  }

  /** One pedal; a 404 for an id the shop has not. */
  one(id: string): PedalRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'pedal', id });
    }
    return row;
  }

  /** Adds a pedal under the next id. */
  create(input: NewPedalDto): PedalRecord {
    this._lastId += 1;
    const row: PedalRecord = {
      id: `pedal-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a pedal. */
  update(input: PedalPatchDto): PedalRecord {
    const before = this.one(input.pedalId);
    const row: PedalRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a pedal; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'pedal', id });
    }
  }
}
