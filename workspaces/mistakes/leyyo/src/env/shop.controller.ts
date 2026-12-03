import { config, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { ShopConfig } from './shop.config.ts';
import { ShopInfoDto, type ShopInfo } from './shop-info.dto.ts';

/** What the shop tells about itself. */
@Controller({ path: '/shop' })
@Public()
export class ShopController {
  /** The currency and the limit of an order. */
  @Get()
  @Output(ShopInfoDto)
  info(): ShopInfo {
    const { currency, maxItems } = config.get(ShopConfig);
    return { currency, maxItems };
  }
}
