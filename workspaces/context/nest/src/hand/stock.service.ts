import { Inject, Injectable, NotFoundException, type OnModuleInit } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import type { CallContext } from '../shop/call-context.ts';
import { ENV } from '../shop/env.ts';
import type { PlaceOrderDto } from '../shop/place-order.dto.ts';
import { TrailLog } from '../shop/trail-log.ts';

/** The stock of the shop, one level below its handlers; the context is handed to it. */
@Injectable()
export class StockService implements OnModuleInit {
  constructor(
    private readonly trail: TrailLog,
    @Inject('STOCK_EVENTS') private readonly events: ClientKafka,
  ) {}

  /** Connects the producer, as the documentation does. */
  async onModuleInit(): Promise<void> {
    await this.events.connect();
  }

  /** Holds bikes back and tells the shop, the id in the headers of the event; no `ghost`. */
  reserve(input: PlaceOrderDto, context: CallContext): PlaceOrderDto {
    this.trail.add('stock.http', context);
    if (input.sku === 'ghost') {
      throw new NotFoundException(`Bike ${input.sku} is not sold here`);
    }
    this.events.emit(ENV.stockReserved, {
      value: input,
      headers: {
        'correlation-id': context.correlationId ?? '',
        ...(context.language === undefined ? {} : { 'accept-language': context.language }),
      },
    });
    return input;
  }

  /** Whether a bike is in stock. */
  has(bikeId: string, context: CallContext): boolean {
    this.trail.add('stock.grpc', context);
    return bikeId !== 'ghost';
  }
}
