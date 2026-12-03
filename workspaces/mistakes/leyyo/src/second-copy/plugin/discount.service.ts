import { Injectable } from '@leyyo/core';

/**
 * The discounts of the web shop, as a plugin that brings its own copy of `@leyyo/core`: the build
 * puts one into `dist/second-copy/plugin/node_modules`, so this file loads that copy.
 */
@Injectable()
export class DiscountService {
  /** The discount of a bike in percent. */
  percentOf(bikeId: string): number {
    return bikeId === 'city-e' ? 10 : 0;
  }
}
