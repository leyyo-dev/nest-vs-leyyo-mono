import { Injectable, NotFoundError } from '@leyyo/core';
import type { RentalPatchDto } from './rental-patch.dto.ts';
import type { RentalRecord } from './rental.record.ts';
import type { NewRentalDto } from './new-rental.dto.ts';

/** What the shop does with its rentals, kept in memory. */
@Injectable()
export class RentalService {
  private readonly _rows = new Map<string, RentalRecord>([
    ['rental-1', { id: 'rental-1', name: 'Rental One', price: 1001 }],
  ]);
  private _lastId = 1;

  /** Every rental. */
  list(): RentalRecord[] {
    return [...this._rows.values()];
  }

  /** One rental; a 404 for an id the shop has not. */
  one(id: string): RentalRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'rental', id });
    }
    return row;
  }

  /** Adds a rental under the next id. */
  create(input: NewRentalDto): RentalRecord {
    this._lastId += 1;
    const id = `rental-${String(this._lastId)}`;
    return this._save({ id, name: input.name, price: input.price });
  }

  /** Changes the given fields of a rental. */
  update(input: RentalPatchDto): RentalRecord {
    const { rentalId, ...changes } = input;
    return this._save({ ...this.one(rentalId), ...changes });
  }

  /** Removes a rental. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'rental', id });
    }
  }

  private _save(row: RentalRecord): RentalRecord {
    this._rows.set(row.id, row);
    return row;
  }
}
