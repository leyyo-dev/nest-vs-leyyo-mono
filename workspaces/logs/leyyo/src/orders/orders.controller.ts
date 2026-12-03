import { Inject, Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Authenticate } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { CheckoutDto, PlacedDto, type Placed } from './checkout.dto.ts';
import { OrderService } from './order.service.ts';

/** The checkout over HTTP, for a signed-in customer. */
@Controller({ path: '/orders' })
@Authenticate()
export class OrdersController {
  @Inject(OrderService)
  private accessor _orders!: OrderService;

  /** Reserves the bikes of the order and publishes it. */
  @Post('/:orderId/checkout')
  @Input(CheckoutDto)
  @Output(PlacedDto)
  checkout(input: CheckoutDto): Promise<Placed> {
    return this._orders.place(input);
  }
}
