import { Body, ConflictException, Controller, GoneException, Post } from '@nestjs/common';
import { I18n, I18nContext } from 'nestjs-i18n';
import { NewOrderDto } from './new-order.dto.ts';
import { StockService } from './stock.service.ts';

/** The orders of the shop, and three routes that only refuse. */
@Controller('orders')
export class OrdersController {
  constructor(private readonly stock: StockService) {}

  /** Takes an order when the stock has the bikes. */
  @Post()
  add(@Body() body: NewOrderDto): { sku: string; quantity: number } {
    this.stock.reserve(body.sku, body.quantity);
    return { sku: body.sku, quantity: body.quantity };
  }

  /** A return that comes too late: an error with an English text only. */
  @Post('returns')
  sendBack(@I18n() i18n: I18nContext): never {
    throw new ConflictException(i18n.t('errors.RETURN_WINDOW_CLOSED', { args: { days: 30 } }));
  }

  /** A coupon that expired: an error whose text has a placeholder nobody fills. */
  @Post('coupons')
  redeem(@Body('code') code: string, @I18n() i18n: I18nContext): never {
    throw new GoneException(i18n.t('errors.COUPON_EXPIRED', { args: { code } }));
  }

  /** An empty gift card: an error with no text in any file. */
  @Post('gift-cards')
  pay(@Body('code') code: string, @I18n() i18n: I18nContext): never {
    throw new ConflictException(i18n.t('errors.GIFT_CARD_EMPTY', { args: { code } }));
  }
}
