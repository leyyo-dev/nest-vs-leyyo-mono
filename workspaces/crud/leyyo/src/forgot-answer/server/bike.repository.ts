import { Injectable } from '@leyyo/core';
import type { BikeRecord } from './bike.record.ts';

/** The bikes of the shop, kept in memory. */
@Injectable()
export class BikeRepository {
  private readonly _rows = new Map<string, BikeRecord>([
    ['bike-1', { id: 'bike-1', model: 'Gravel One', price: 189900, color: 'sand' }],
    ['bike-2', { id: 'bike-2', model: 'City E', price: 249900, color: 'black' }],
  ]);
  private _lastId = 2;

  /** Every bike. */
  list(): BikeRecord[] {
    return [...this._rows.values()];
  }

  /** The bike of an id, if the shop has it. */
  find(id: string): BikeRecord | undefined {
    return this._rows.get(id);
  }

  /** Keeps a new bike under the next id. */
  insert(fields: Omit<BikeRecord, 'id'>): BikeRecord {
    this._lastId += 1;
    return this.save({ ...fields, id: `bike-${String(this._lastId)}` });
  }

  /** Keeps a bike under its id. */
  save(row: BikeRecord): BikeRecord {
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a bike; whether the shop had it. */
  remove(id: string): boolean {
    return this._rows.delete(id);
  }
}
