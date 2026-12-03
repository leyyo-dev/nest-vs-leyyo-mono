import { Body, Controller, HttpStatus, Post } from '@nestjs/common';
import { NewOrderDto } from './new-order.dto.ts';
import { ShopException } from './shop.exception.ts';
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
  sendBack(): never {
    throw new ShopException('errors.return-window-closed', { days: 30 }, HttpStatus.CONFLICT);
  }

  /** A coupon that expired: an error whose text has a placeholder nobody fills. */
  @Post('coupons')
  redeem(@Body('code') code: string): never {
    throw new ShopException('errors.coupon-expired', { code }, HttpStatus.GONE);
  }

  /** An empty gift card: an error with no text in any file. */
  @Post('gift-cards')
  pay(@Body('code') code: string): never {
    throw new ShopException('errors.gift-card-empty', { code }, HttpStatus.CONFLICT);
  }
}
