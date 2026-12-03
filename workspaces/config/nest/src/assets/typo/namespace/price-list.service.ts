import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { shopConfig } from '../../../shop/shop.config.ts';

/** Reads the page size through the injected namespace, with the property misspelled. */
@Injectable()
export class PriceListService {
  constructor(@Inject(shopConfig.KEY) private readonly shop: ConfigType<typeof shopConfig>) {}

  pageSize(): number {
    return this.shop.pageSzie;
  }
}
