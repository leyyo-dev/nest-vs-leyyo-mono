import { Inject, Injectable } from '@leyyo/core';
import { Trail } from '../shop/trail.ts';
import type { Reservation } from './reservation.dto.ts';
import type { ReserveDto } from './reserve.dto.ts';
import { SkuNotFoundError } from './sku-not-found.error.ts';
import { StockProducer } from './stock.producer.ts';

/** The stock of the shop, one level below its handlers; it never sees a request. */
@Injectable()
export class StockService {
  @Inject(Trail)
  private accessor _trail!: Trail;
  @Inject(StockProducer)
  private accessor _events!: StockProducer;

  /** Holds bikes back and tells the shop; the shop sells no `ghost`. */
  async reserve(input: ReserveDto): Promise<Reservation> {
    this._trail.note('stock.http');
    if (input.sku === 'ghost') {
      throw new SkuNotFoundError({ sku: input.sku });
    }
    await this._events.reserved({ sku: input.sku, quantity: input.quantity });
    return { sku: input.sku, quantity: input.quantity };
  }

  /** Whether a bike is in stock. */
  has(bikeId: string): boolean {
    this._trail.note('stock.grpc');
    return bikeId !== 'ghost';
  }
}
