import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../shop/auth.guard.ts';
import type { OrderRecord } from '../shop/order.model.ts';
import { PlaceOrderDto } from '../shop/place-order.dto.ts';
import type { ShopRequest } from '../shop/shop-request.ts';
import { contextOf } from './context-of.ts';
import { OrderService } from './order.service.ts';

/** The orders of the shop over HTTP, for a signed-in customer. */
@Controller('orders')
@UseGuards(AuthGuard)
export class OrdersController {
  constructor(private readonly orders: OrderService) {}

  /** Places an order; the context of the request is handed to the service. */
  @Post()
  place(@Body() input: PlaceOrderDto, @Req() request: ShopRequest): Promise<OrderRecord> {
    return this.orders.place(input, contextOf(request));
  }
}
