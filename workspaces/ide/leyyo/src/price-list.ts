import { token } from '@leyyo/core';
import { FQN } from './leyyo/namespace.ts';

/** The prices of the shop; an interface, so it exists only for the compiler. */
export interface PriceList {
  /** The price of a bike in cents. */
  priceOf(bikeId: string): number;
}

/** The key of the price list in the container. */
export const PRICE_LIST = token<PriceList>(FQN.of('PriceList'));
