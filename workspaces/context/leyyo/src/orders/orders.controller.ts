import { Inject, Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Authenticate } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { OrderDto, type Order } from './order.dto.ts';
import { OrderService } from './order.service.ts';
import { PlaceOrderDto } from './place-order.dto.ts';

/** The orders of the shop over HTTP, for a signed-in customer. */
@Controller({ path: '/orders' })
@Authenticate()
export class OrdersController {
  @Inject(OrderService)
  private accessor _orders!: OrderService;

  /** Places an order. */
  @Post()
  @Input(PlaceOrderDto)
  @Output(OrderDto)
  place(input: PlaceOrderDto): Promise<Order> {
    return this._orders.place(input);
  }
}
