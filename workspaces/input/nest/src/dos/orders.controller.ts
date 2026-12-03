import { Body, Controller, Post } from '@nestjs/common';
import { LimitedOrderDto } from './limited-order.dto.ts';
import { NewOrderDto } from './new-order.dto.ts';
import type { OrderFields, PlacedOrder } from './placed-order.ts';

/** The orders of the web shop over HTTP, open to anyone. */
@Controller()
export class OrdersController {
  /** Places an order and answers what it counted. */
  @Post('orders')
  place(@Body() input: NewOrderDto): PlacedOrder {
    return this._placed(input);
  }

  /** The same with the DTO that has the size decorators. */
  @Post('limited/orders')
  placeLimited(@Body() input: LimitedOrderDto): PlacedOrder {
    return this._placed(input);
  }

  private _placed(input: OrderFields): PlacedOrder {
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
