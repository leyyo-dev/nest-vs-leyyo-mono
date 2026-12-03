import type { PriceList } from './price-list.ts';

/** The prices as the shop printed them. */
export class StaticPriceList implements PriceList {
  /** The price of a bike in cents. */
  priceOf(bikeId: string): number {
    return bikeId === 'b-1' ? 129_900 : 89_900;
  }
}
