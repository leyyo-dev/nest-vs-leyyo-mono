import { randomUUID } from 'node:crypto';
import { Body, Controller, Headers, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../shop/auth.guard.ts';
import { CheckoutDto, type Placed } from './checkout.dto.ts';
import { OrderService } from './order.service.ts';

/** The checkout over HTTP, for a signed-in customer. */
@Controller('orders')
@UseGuards(AuthGuard)
export class OrdersController {
  constructor(private readonly orders: OrderService) {}

  /** Reserves the bikes of the order and publishes it; the caller's `Correlation-Id` goes along. */
  @Post(':orderId/checkout')
  checkout(
    @Param('orderId') orderId: string,
    @Body() order: CheckoutDto,
    @Headers('correlation-id') correlationId?: string,
  ): Promise<Placed> {
    return this.orders.place(orderId, order, correlationId ?? randomUUID());
  }
}
