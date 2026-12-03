/** The prices of the shop; an interface, so it exists only for the compiler. */
export interface PriceList {
  /** The price of a bike in cents. */
  priceOf(bikeId: string): number;
}
