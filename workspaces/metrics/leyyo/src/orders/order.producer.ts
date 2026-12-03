import { Input } from '@leyyo/core';
import { Producer, Publish, published } from '@leyyo/broker';
import { ORDER_PLACED } from '../shop/topics.ts';
import { OrderPlacedDto } from './order.dto.ts';

/** Publishes the events of the orders. */
@Producer()
export class OrderProducer {
  /** Publishes a placed order. */
  @Publish(ORDER_PLACED)
  @Input(OrderPlacedDto)
  placed(data: OrderPlacedDto): Promise<void> {
    return published(data);
  }
}
