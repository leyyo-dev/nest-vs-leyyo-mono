import { Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { NewOrderDto, PlacedOrderDto, type PlacedOrder } from './order.dto.ts';

/** The orders of the web shop: a JSON body the client may send slowly. */
@Controller({ path: '/orders' })
@Public()
export class OrdersController {
  /** Places an order. */
  @Post()
  @Input(NewOrderDto)
  @Output(PlacedOrderDto)
  place(input: NewOrderDto): PlacedOrder {
    return { sku: input.sku, quantity: input.quantity };
  }
}
