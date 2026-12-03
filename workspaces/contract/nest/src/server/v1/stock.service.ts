import { Injectable } from '@nestjs/common';
import { BikeNotFoundException } from './bike-not-found.exception.ts';
import { OutOfStockException } from './out-of-stock.exception.ts';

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
export class StockService {
  private reservations = 0;

  /** The stock of a bike. */
  one(bikeId: string): StockRow {
    const row = ROWS.find((r) => r.bikeId === bikeId);
    if (row === undefined) {
      throw new BikeNotFoundException(bikeId);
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
      throw new OutOfStockException(bikeId, quantity, row.quantity);
    }
    this.reservations += 1;
    return `reservation-${String(this.reservations).padStart(6, '0')}`;
  }
}
