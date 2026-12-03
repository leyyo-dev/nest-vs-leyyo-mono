import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../shop/auth.guard.ts';
import { constructed } from '../shop/constructions.ts';
import type { OrderRecord } from '../shop/order.model.ts';
import { PlaceOrderDto } from '../shop/place-order.dto.ts';
import { OrderService } from './order.service.ts';

/** The orders of the shop over HTTP, for a signed-in customer. */
@Controller('orders')
@UseGuards(AuthGuard)
export class OrdersController {
  constructor(private readonly orders: OrderService) {
    constructed('OrdersController');
  }

  /** Places an order; nothing of the request is handed on. */
  @Post()
  place(@Body() input: PlaceOrderDto): Promise<OrderRecord> {
    return this.orders.place(input);
  }
}
