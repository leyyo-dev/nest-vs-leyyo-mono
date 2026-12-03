import type { OutOfStockBody, Reservation, ReserveBody } from '../v1/stock.interface.ts';

/** How many of an article are left; this version renames `available` to `inStock`. */
export interface Stock {
  sku: string;
  inStock: number;
}

export type { OutOfStockBody, Reservation, ReserveBody };
