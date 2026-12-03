import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** What the shop tells about itself. */
@Controller('shop')
export class ShopController {
  constructor(private readonly config: ConfigService) {}

  /** The currency and the limit of an order. */
  @Get()
  info(): { currency: string | undefined; maxItems: number | undefined } {
    return {
      currency: this.config.get<string>('SHOP_CURRENCY'),
      maxItems: this.config.get<number>('SHOP_MAX_ITEMS'),
    };
  }
}
