import { Controller } from '@nestjs/common';
import { Ctx, EventPattern, KafkaContext } from '@nestjs/microservices';
import { ENV } from '../shop/env.ts';
import { TrailLog } from '../shop/trail-log.ts';

/** Hears what the stock service did for an order. */
@Controller()
export class StockReservedHandler {
  constructor(private readonly trail: TrailLog) {}

  /** Bikes were held back; the id is read from the headers of the message. */
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-arguments -- `<string>` picks the untyped overload: Nest 12's typed one refuses the documented `@Ctx()` parameter
  @EventPattern<string>(ENV.stockReserved)
  reserved(@Ctx() context: KafkaContext): void {
    const headers = context.getMessage().headers ?? {};
    this.trail.add('orders.kafka', {
      correlationId: headers['correlation-id']?.toString(),
      language: headers['accept-language']?.toString(),
    });
  }
}
