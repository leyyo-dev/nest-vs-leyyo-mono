import { Inject, Injectable, NotFoundException, type OnModuleInit } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { ClsService } from 'nestjs-cls';
import { ENV } from '../shop/env.ts';
import type { PlaceOrderDto } from '../shop/place-order.dto.ts';
import { ClsTrail } from './cls-trail.ts';
import type { ShopStore } from './shop-store.ts';

/** The stock of the shop, one level below its handlers; it never sees a request. */
@Injectable()
export class StockService implements OnModuleInit {
  constructor(
    private readonly trail: ClsTrail,
    private readonly cls: ClsService<ShopStore>,
    @Inject('STOCK_EVENTS') private readonly events: ClientKafka,
  ) {}

  /** Connects the producer, as the documentation does. */
  async onModuleInit(): Promise<void> {
    await this.events.connect();
  }

  /** Holds bikes back and tells the shop, the context in the headers of the event; no `ghost`. */
  reserve(input: PlaceOrderDto): PlaceOrderDto {
    this.trail.note('stock.http');
    if (input.sku === 'ghost') {
      throw new NotFoundException(`Bike ${input.sku} is not sold here`);
    }
    const language = this.cls.get('language');
    this.events.emit(ENV.stockReserved, {
      value: input,
      headers: {
        'correlation-id': this.cls.getId(),
        ...(language === undefined ? {} : { 'accept-language': language }),
      },
    });
    return input;
  }

  /** Whether a bike is in stock. */
  has(bikeId: string): boolean {
    this.trail.note('stock.grpc');
    return bikeId !== 'ghost';
  }
}
