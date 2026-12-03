import { Input } from '@leyyo/core';
import { Producer, Publish, published } from '@leyyo/broker';
import { STOCK_RESERVED } from '../shop/topics.ts';
import type { Reservation } from './reservation.dto.ts';
import { StockReservedDto } from './stock-reserved.dto.ts';

/** Publishes the events of the stock. */
@Producer()
export class StockProducer {
  /** Publishes that bikes were held back. */
  @Publish(STOCK_RESERVED)
  @Input(StockReservedDto)
  reserved(data: Reservation): Promise<void> {
    return published(data);
  }
}
