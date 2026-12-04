import { Injectable, NotFoundError } from '@leyyo/core';
import type { CassettePatchDto } from './cassette-patch.dto.ts';
import type { CassetteRecord } from './cassette.record.ts';
import type { NewCassetteDto } from './new-cassette.dto.ts';

/** What the shop does with its cassettes, kept in memory. */
@Injectable()
export class CassetteService {
  private readonly _rows = new Map<string, CassetteRecord>([
    ['cassette-1', { id: 'cassette-1', name: 'First cassette', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every cassette. */
  list(): CassetteRecord[] {
    return [...this._rows.values()];
  }

  /** One cassette; a 404 for an id the shop has not. */
  one(id: string): CassetteRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'cassette', id });
    }
    return row;
  }

  /** Adds a cassette under the next id. */
  create(input: NewCassetteDto): CassetteRecord {
    this._lastId += 1;
    const row: CassetteRecord = {
      id: `cassette-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a cassette. */
  update(input: CassettePatchDto): CassetteRecord {
    const before = this.one(input.cassetteId);
    const row: CassetteRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a cassette; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'cassette', id });
    }
  }
}
