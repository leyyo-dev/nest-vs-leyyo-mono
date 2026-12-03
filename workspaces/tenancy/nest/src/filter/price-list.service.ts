import { Injectable } from '@nestjs/common';
import { BikesRepository } from './bikes.repository.ts';

/** The price list of a shop; `loads` counts how often the bikes were read. */
@Injectable()
export class PriceListService {
  /** How many times each list was really loaded. */
  readonly loads = { prices: 0, quick: 0 };

  constructor(private readonly bikes: BikesRepository) {}

  /** The price list of the caller's shop. */
  async lines(list: 'prices' | 'quick'): Promise<string[]> {
    this.loads[list] += 1;
    return (await this.bikes.findAll()).map((b) => `${b.model}: ${String(b.price)}`);
  }
}
