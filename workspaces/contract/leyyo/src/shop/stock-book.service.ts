import { Injectable } from '@leyyo/core';
import { BikeNotFoundError } from '../contract/v1/bike-not-found.error.ts';
import { OutOfStockError } from '../contract/v1/out-of-stock.error.ts';

/** A bike of the shop as the stock service keeps it. */
export interface StockRow {
  readonly bikeId: string;
  readonly branch: string;
  readonly quantity: number;
}

const ROWS: readonly StockRow[] = [
  { bikeId: 'gravel-one', branch: 'north', quantity: 4 },
  { bikeId: 'road-pro', branch: 'north', quantity: 2 },
  { bikeId: 'city-e', branch: 'south', quantity: 0 },
];

/** The stock of the bike shop; every variant of the server reads the same rows. */
@Injectable()
export class StockBook {
  private _reservations = 0;

  /** The stock of a bike. */
  one(bikeId: string): StockRow {
    const row = ROWS.find((r) => r.bikeId === bikeId);
    if (row === undefined) {
      throw new BikeNotFoundError({ bikeId });
    }
    return row;
  }

  /** The bikes of a branch, or all of them. */
  list(branch: string | undefined): readonly StockRow[] {
    return ROWS.filter((r) => branch === undefined || r.branch === branch);
  }

  /** Holds bikes back; the id of the reservation. */
  reserve(bikeId: string, quantity: number): string {
    const row = this.one(bikeId);
    if (row.quantity < quantity) {
      throw new OutOfStockError({ bikeId, requested: quantity, available: row.quantity });
    }
    this._reservations += 1;
    return `reservation-${String(this._reservations).padStart(6, '0')}`;
  }
}
