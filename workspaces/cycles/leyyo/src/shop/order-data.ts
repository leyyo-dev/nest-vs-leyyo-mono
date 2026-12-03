/** An order of the web shop as the services of the topic keep it. */
export interface OrderRow {
  readonly id: string;
  readonly bikeId: string;
  readonly totalCents: number;
}

/** The orders of the web shop: the first is paid in full, the second in part. */
export const ORDER_ROWS: readonly OrderRow[] = [
  { id: 'order-000001', bikeId: 'gravel-one', totalCents: 79_900 },
  { id: 'order-000002', bikeId: 'city-e', totalCents: 159_800 },
];

/** What was paid for each order, in cents. */
export const PAID_CENTS: Readonly<Record<string, number>> = {
  'order-000001': 79_900,
  'order-000002': 50_000,
};

/** The bikes held back for an order. */
export const RESERVED_BIKE_IDS: readonly string[] = ['gravel-one', 'city-e'];

/** The receipt of an order: its total and whether it is paid. */
export interface Receipt {
  readonly id: string;
  readonly totalCents: number;
  readonly isPaid: boolean;
}
