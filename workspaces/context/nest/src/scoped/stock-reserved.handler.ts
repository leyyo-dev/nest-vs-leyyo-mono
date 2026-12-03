import { Controller } from '@nestjs/common';
import { EventPattern } from '@nestjs/microservices';
import { constructed } from '../shop/constructions.ts';
import { ENV } from '../shop/env.ts';
import { ScopedTrail } from './scoped-trail.ts';

/** Hears what the stock service did for an order; request-scoped through the trail it injects. */
@Controller()
export class StockReservedHandler {
  constructor(private readonly trail: ScopedTrail) {
    constructed('StockReservedHandler');
  }

  /** Bikes were held back. */
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-arguments -- `<string>` picks the untyped overload, as the handler of the other rows does
  @EventPattern<string>(ENV.stockReserved)
  reserved(): void {
    this.trail.note('orders.kafka');
  }
}
