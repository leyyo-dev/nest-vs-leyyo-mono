import { Controller, UseInterceptors } from '@nestjs/common';
import { EventPattern } from '@nestjs/microservices';
import { ClsInterceptor } from 'nestjs-cls';
import { ENV } from '../shop/env.ts';
import { ClsTrail } from './cls-trail.ts';

/** Hears what the stock service did for an order; the interceptor opens the store of a message. */
@Controller()
@UseInterceptors(ClsInterceptor)
export class StockReservedHandler {
  constructor(private readonly trail: ClsTrail) {}

  /** Bikes were held back. */
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-arguments -- `<string>` picks the untyped overload, as the handler of the other rows does
  @EventPattern<string>(ENV.stockReserved)
  reserved(): void {
    this.trail.note('orders.kafka');
  }
}
