import { Body, Controller, Param, Post, Query } from '@nestjs/common';
import { CheckoutDto, type Placed } from './checkout.dto.ts';
import { OrderService } from './order.service.ts';

/** The checkout over HTTP; every route reserves the bike and differs in how the failure is wrapped. */
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrderService) {}

  /** The failure of the store wrapped by the store and by the service, each with its cause. */
  @Post(':orderId/checkout')
  checkout(
    @Param('orderId') orderId: string,
    @Query('notify') notify: string,
    @Body() order: CheckoutDto,
  ): Promise<Placed> {
    return this.orders.place(orderId, notify, order);
  }

  /** The service forgot the cause. */
  @Post(':orderId/checkout-bare')
  checkoutBare(
    @Param('orderId') orderId: string,
    @Query('notify') notify: string,
    @Body() order: CheckoutDto,
  ): Promise<Placed> {
    return this.orders.placeBare(orderId, notify, order);
  }

  /** The service threw an HTTP exception of status 500. */
  @Post(':orderId/checkout-broken')
  checkoutBroken(@Param('orderId') orderId: string, @Body() order: CheckoutDto): Promise<Placed> {
    return this.orders.placeBroken(orderId, order);
  }

  /** The service threw an HTTP exception of status 503. */
  @Post(':orderId/checkout-paused')
  checkoutPaused(@Param('orderId') orderId: string, @Body() order: CheckoutDto): Promise<Placed> {
    return this.orders.placePaused(orderId, order);
  }
}
