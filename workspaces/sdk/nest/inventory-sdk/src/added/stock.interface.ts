import type { OutOfStockBody, Reservation, ReserveBody } from '../v1/stock.interface.ts';

/** How many of an article are left; this version adds the warehouse that has them. */
export interface Stock {
  sku: string;
  available: number;
  warehouse: string;
}

export type { OutOfStockBody, Reservation, ReserveBody };
