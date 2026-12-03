/** A bike as the shop keeps it; `costCents` is what Velo paid for it and never leaves the shop. */
export interface BikeRow {
  readonly id: string;
  readonly name: string;
  readonly priceCents: number;
  readonly costCents: number;
}

/** The bikes of the web shop. */
export const BIKE_ROWS: readonly BikeRow[] = [
  { id: 'gravel-one', name: 'Gravel One', priceCents: 79_900, costCents: 41_200 },
  { id: 'city-e', name: 'City E', priceCents: 159_800, costCents: 98_700 },
];

/** A bike as the shop shows it. */
export interface Bike {
  readonly id: string;
  readonly name: string;
  readonly priceCents: number;
}
