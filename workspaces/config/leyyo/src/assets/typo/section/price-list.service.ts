import { config, Injectable } from '@leyyo/core';
import { ShopConfig } from '../../../shop/shop.config.ts';

/** Reads the page size of the section, with the field misspelled. */
@Injectable()
export class PriceListService {
  pageSize(): number {
    return config.get(ShopConfig).pageSzie;
  }
}
