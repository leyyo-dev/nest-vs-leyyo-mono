/** The stock of a bike, as the handlers answer it on every transport. */
export interface StockRecord {
  readonly bikeId: string;
  readonly isInStock: boolean;
}
