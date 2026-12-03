import { Inject, Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import type { OrderRecord } from '@leyyo/nest-vs-leyyo-shared';
import { NewOrderDto, OrderDto } from './order.dto.ts';
import { ShopStore } from './shop-store.ts';

/** The orders of the web shop. */
@Controller({ path: '/orders' })
@Public()
export class OrdersController {
  @Inject(ShopStore)
  private accessor _store!: ShopStore;

  /** Places an order. */
  @Post()
  @Input(NewOrderDto)
  @Output(OrderDto)
  create(input: NewOrderDto): OrderRecord {
    return this._store.addOrder(input.customerId, input.lines);
  }
}
