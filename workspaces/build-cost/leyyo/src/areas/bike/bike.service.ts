import { Injectable, NotFoundError } from '@leyyo/core';
import type { BikePatchDto } from './bike-patch.dto.ts';
import type { BikeRecord } from './bike.record.ts';
import type { NewBikeDto } from './new-bike.dto.ts';

/** What the shop does with its bikes, kept in memory. */
@Injectable()
export class BikeService {
  private readonly _rows = new Map<string, BikeRecord>([
    ['bike-1', { id: 'bike-1', name: 'Bike One', price: 1000 }],
  ]);
  private _lastId = 1;

  /** Every bike. */
  list(): BikeRecord[] {
    return [...this._rows.values()];
  }

  /** One bike; a 404 for an id the shop has not. */
  one(id: string): BikeRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'bike', id });
    }
    return row;
  }

  /** Adds a bike under the next id. */
  create(input: NewBikeDto): BikeRecord {
    this._lastId += 1;
    const id = `bike-${String(this._lastId)}`;
    return this._save({ id, name: input.name, price: input.price });
  }

  /** Changes the given fields of a bike. */
  update(input: BikePatchDto): BikeRecord {
    const { bikeId, ...changes } = input;
    return this._save({ ...this.one(bikeId), ...changes });
  }

  /** Removes a bike. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'bike', id });
    }
  }

  private _save(row: BikeRecord): BikeRecord {
    this._rows.set(row.id, row);
    return row;
  }
}
