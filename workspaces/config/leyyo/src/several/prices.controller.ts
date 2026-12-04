import { config, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { ShopConfig } from '../shop/shop.config.ts';
import { PriceDto, type Price } from './price.dto.ts';

/** The price of the gravel bike in the currency of the shop. */
@Controller({ path: '/prices' })
@Public()
export class PricesController {
  /** The one price of the scenario. */
  @Get('/gravel-one')
  @NoInput()
  @Output(PriceDto)
  price(): Price {
    return { cents: 79_900, currency: config.get(ShopConfig).currency };
  }
}
