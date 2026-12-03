import { Input, Output } from '@leyyo/core';
import { Patch } from '@leyyo/common-http';
import { Controller } from '@leyyo/server';
import { OrderChangeDto, OrderDto, type Order } from './order-change.dto.ts';
import { OrderLockedError } from './order-locked.error.ts';

/** The orders of the shop; order `o-7` is being packed. */
@Controller({ path: '/orders' })
export class OrdersController {
  /** Changes the quantity of an order that is not locked. */
  @Patch('/:orderId')
  @Input(OrderChangeDto)
  @Output(OrderDto)
  change(input: OrderChangeDto): Order {
    if (input.orderId === 'o-7') {
      throw new OrderLockedError({ orderId: input.orderId });
    }
    return { orderId: input.orderId, quantity: input.quantity };
  }
}
