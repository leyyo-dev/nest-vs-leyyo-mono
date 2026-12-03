/** A booked charge or refund, as the handlers answer it. */
export interface Charge {
  readonly id: string;
  readonly orderId: string;
  readonly amountCents: number;
}

/** What the shop booked so far. */
export interface Ledger {
  readonly charges: number;
  readonly refunds: number;
}
