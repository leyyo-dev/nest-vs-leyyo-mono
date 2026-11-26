import { Body, Controller, Post } from '@nestjs/common';
import type { OrderRecord } from '@leyyo/nest-vs-leyyo-shared';
import { NewOrderDto } from './order.dto.ts';
import { ShopStore } from './shop-store.ts';

/** The orders of the web shop. */
@Controller('orders')
export class OrdersController {
  constructor(private readonly _store: ShopStore) {}

  /** Places an order. */
  @Post()
  create(@Body() input: NewOrderDto): OrderRecord {
    return this._store.addOrder(input.customerId, input.lines);
  }
}
