import { Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { NewOrderDto, PlacedOrderDto, type PlacedOrder } from './order.dto.ts';

/** The orders of the web shop over HTTP, open to anyone. */
@Controller({ path: '/orders' })
@Public()
export class OrdersController {
  /** Places an order and answers what it counted. */
  @Post()
  @Input(NewOrderDto)
  @Output(PlacedOrderDto)
  place(input: NewOrderDto): PlacedOrder {
    let partDepth = 0;
    for (let part = input.part; part !== undefined; part = part.part) {
      partDepth += 1;
    }
    return {
      bikeId: input.bikeId,
      tagCount: input.tags?.length ?? 0,
      optionCount: Object.keys(input.options ?? {}).length,
      partDepth,
    };
  }
}
