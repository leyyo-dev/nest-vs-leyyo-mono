import { Body, ConflictException, Controller, GoneException, Post } from '@nestjs/common';
import { I18nService } from '@nestjs/i18n';
import { NewOrderDto } from './new-order.dto.ts';
import { StockService } from './stock.service.ts';

/** The orders of the shop, and three routes that only refuse. */
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly stock: StockService,
    private readonly i18n: I18nService,
  ) {}

  /** Takes an order when the stock has the bikes. */
  @Post()
  add(@Body() body: NewOrderDto): { sku: string; quantity: number } {
    this.stock.reserve(body.sku, body.quantity);
    return { sku: body.sku, quantity: body.quantity };
  }

  /** A return that comes too late: an error with an English text only. */
  @Post('returns')
  sendBack(): never {
    throw new ConflictException(this.i18n.t('errors.returnWindowClosed', { args: { days: 30 } }));
  }

  /** A coupon that expired: an error whose text has a placeholder nobody fills. */
  @Post('coupons')
  redeem(@Body('code') code: string): never {
    throw new GoneException(this.i18n.t('errors.couponExpired', { args: { code } }));
  }

  /**
   * An empty gift card: an error with no text in any file. `t('errors.giftCardEmpty')` does not
   * compile with the typed keys, so the route takes `translate()`, the unchecked form.
   */
  @Post('gift-cards')
  pay(@Body('code') code: string): never {
    throw new ConflictException(this.i18n.translate('errors.giftCardEmpty', { args: { code } }));
  }
}
