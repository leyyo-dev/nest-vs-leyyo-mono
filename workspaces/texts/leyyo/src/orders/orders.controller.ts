import { Inject, Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { StockService } from '../stock/stock.service.ts';
import { CouponExpiredError } from './coupon-expired.error.ts';
import { GiftCardEmptyError } from './gift-card-empty.error.ts';
import { CodeDto, NewOrderDto, OrderDto, type Order } from './new-order.dto.ts';
import { ReturnWindowClosedError } from './return-window-closed.error.ts';

/** The orders of the shop, and three routes that only refuse. */
@Controller({ path: '/orders' })
@Public()
export class OrdersController {
  @Inject(StockService)
  private accessor _stock!: StockService;

  /** Takes an order when the stock has the bikes. */
  @Post()
  @Input(NewOrderDto)
  @Output(OrderDto)
  add(input: NewOrderDto): Order {
    this._stock.reserve(input.sku, input.quantity);
    return { sku: input.sku, quantity: input.quantity };
  }

  /** A return that comes too late: an error with an English text only. */
  @Post('/returns')
  @Input(CodeDto)
  @Output('leyyo.core.PlainText')
  sendBack(): string {
    throw new ReturnWindowClosedError({ days: 30 });
  }

  /** A coupon that expired: an error whose text has a placeholder nobody fills. */
  @Post('/coupons')
  @Input(CodeDto)
  @Output('leyyo.core.PlainText')
  redeem(input: CodeDto): string {
    throw new CouponExpiredError({ code: input.code });
  }

  /** An empty gift card: an error with no text in any file. */
  @Post('/gift-cards')
  @Input(CodeDto)
  @Output('leyyo.core.PlainText')
  pay(input: CodeDto): string {
    throw new GiftCardEmptyError({ code: input.code });
  }
}
