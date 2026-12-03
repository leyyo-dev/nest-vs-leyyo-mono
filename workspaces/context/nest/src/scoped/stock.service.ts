import { Inject, Injectable } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { constructed } from '../shop/constructions.ts';
import { ENV } from '../shop/env.ts';
import type { PlaceOrderDto } from '../shop/place-order.dto.ts';
import { RequestContext } from './request-context.ts';
import { ScopedTrail } from './scoped-trail.ts';

/** The stock of the shop, one level below its handler; it never sees the request. */
@Injectable()
export class StockService {
  constructor(
    private readonly trail: ScopedTrail,
    private readonly context: RequestContext,
    @Inject('STOCK_EVENTS') private readonly events: ClientKafka,
  ) {
    constructed('StockService');
  }

  /** Holds bikes back and tells the shop, the context in the headers of the event. */
  reserve(input: PlaceOrderDto): PlaceOrderDto {
    this.trail.note('stock.http');
    this.events.emit(ENV.stockReserved, {
      value: input,
      headers: {
        'correlation-id': this.context.correlationId ?? '',
        ...(this.context.language === undefined
          ? {}
          : { 'accept-language': this.context.language }),
      },
    });
    return input;
  }
}
