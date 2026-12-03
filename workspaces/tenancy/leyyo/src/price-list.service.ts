import { Inject, Injectable } from '@leyyo/core';
import { Cacheable } from '@leyyo/cache-aside';
import { BikeRepo } from './bike.repo.ts';
import { shopCtx } from './shop-ctx.ts';

/** The price list of a shop, kept in the cache; `loads` counts how often the bikes were read. */
@Injectable()
export class PriceListService {
  @Inject(BikeRepo)
  private accessor _bikes!: BikeRepo;

  /** How many times each list was really loaded. */
  readonly loads = { prices: 0, quick: 0 };

  /** The price list of the caller's shop: the tenant is part of the cache key (`context`). */
  @Cacheable({ name: 'price-list', context: [shopCtx.tokens.tenantId] })
  async prices(): Promise<string[]> {
    this.loads.prices += 1;
    return this._lines();
  }

  /** The forgotten step: a new cached method, written without `context`. */
  @Cacheable({ name: 'quick-price-list' })
  async quick(): Promise<string[]> {
    this.loads.quick += 1;
    return this._lines();
  }

  private async _lines(): Promise<string[]> {
    const page = await this._bikes.list();
    return page.items.map((b) => `${b.model}: ${String(b.price)}`);
  }
}
