import { config, OnBootstrap } from '@leyyo/core';
import { ShopConfig } from '../shop/shop.config.ts';

/** The price list of the shop, warmed once the config is loaded; `@Injectable()` is forgotten. */
export class PriceList {
  private _pageSize = 0;

  /** The bikes of one page of the list. */
  get pageSize(): number {
    return this._pageSize;
  }

  /** Reads the page size at the bootstrap. */
  @OnBootstrap()
  warm(): void {
    this._pageSize = config.get(ShopConfig).pageSize;
  }
}
