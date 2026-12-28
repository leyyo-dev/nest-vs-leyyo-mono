import { Input, Fqn } from '@leyyo/core';
import { Producer, Publish, published, type ProduceOptions } from '@leyyo/broker';
import { OrderPlacedDto } from './shop-events.dto.ts';
import { ORDER_PLACED } from './topics.ts';
import { FQN } from './leyyo/namespace.ts';

/** Publishes the events of the orders; the data is checked by its DTO before it is sent. */
@Fqn(FQN.of('OrderProducer'))
@Producer()
export class OrderProducer {
  /** Publishes a placed order. */
  @Publish(ORDER_PLACED)
  @Input(OrderPlacedDto)
  placed(data: OrderPlacedDto, options?: ProduceOptions): Promise<void> {
    return published(data, options);
  }
}
