import { readFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { Injectable } from '@nestjs/common';

/** An article of the shop as the inventory keeps it. */
export interface StockRow {
  readonly sku: string;
  readonly available: number;
  readonly warehouse: string;
}

const ROWS: readonly StockRow[] = [
  { sku: 'gravel-one', available: 4, warehouse: 'izmir' },
  { sku: 'road-pro', available: 2, warehouse: 'izmir' },
  { sku: 'city-e', available: 0, warehouse: 'bursa' },
  { sku: 'slow-tandem', available: 1, warehouse: 'bursa' },
  { sku: 'ledger-lost', available: 1, warehouse: 'bursa' },
  { sku: 'retired-fixie', available: 3, warehouse: 'izmir' },
];
/** How long the row of `slow-tandem` takes: longer than its callers wait. */
const SLOW_MS = 1500;
/** The ledger of `ledger-lost`, a file that is not there: reading it fails as a broken store does. */
const LOST_LEDGER = '/var/lib/velo/ledger-lost.json';

/** The stock of the bike shop; every version of the service reads the same rows. */
@Injectable()
export class StockService {
  private reservations = 0;

  /** The row of an article, `undefined` for one the shop does not sell. */
  async find(sku: string): Promise<StockRow | undefined> {
    if (sku === 'slow-tandem') {
      await sleep(SLOW_MS);
    }
    if (sku === 'ledger-lost') {
      await readFile(LOST_LEDGER);
    }
    return ROWS.find((r) => r.sku === sku);
  }

  /** Holds articles back; the id of the reservation. */
  hold(): string {
    this.reservations += 1;
    return `reservation-${String(this.reservations).padStart(6, '0')}`;
  }
}
