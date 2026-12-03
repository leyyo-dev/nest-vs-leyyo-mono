import { Inject, Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { CheckoutDto, PlacedDto, type Placed } from './checkout.dto.ts';
import { OrderService } from './order.service.ts';

/** The checkout over HTTP; every route reserves the bike and differs in how the failure is wrapped. */
@Controller({ path: '/orders' })
@Public()
export class OrdersController {
  @Inject(OrderService)
  private accessor _orders!: OrderService;

  /** The failure of the store wrapped by the store and by the service, each with its cause. */
  @Post('/:orderId/checkout')
  @Input(CheckoutDto)
  @Output(PlacedDto)
  checkout(input: CheckoutDto): Promise<Placed> {
    return this._orders.place(input);
  }

  /** The service forgot the cause. */
  @Post('/:orderId/checkout-bare')
  @Input(CheckoutDto)
  @Output(PlacedDto)
  checkoutBare(input: CheckoutDto): Promise<Placed> {
    return this._orders.placeBare(input);
  }

  /** The service threw an HTTP error of status 500. */
  @Post('/:orderId/checkout-broken')
  @Input(CheckoutDto)
  @Output(PlacedDto)
  checkoutBroken(input: CheckoutDto): Promise<Placed> {
    return this._orders.placeBroken(input);
  }

  /** The service threw an HTTP error of status 503. */
  @Post('/:orderId/checkout-paused')
  @Input(CheckoutDto)
  @Output(PlacedDto)
  checkoutPaused(input: CheckoutDto): Promise<Placed> {
    return this._orders.placePaused(input);
  }
}
