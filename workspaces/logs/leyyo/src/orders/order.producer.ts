import { Input, Fqn } from '@leyyo/core';
import { Producer, Publish, published, type ProduceOptions } from '@leyyo/broker';
import { OrderPlacedDto, type OrderPlaced } from '../shop/order-placed.dto.ts';
import { ORDER_PLACED } from '../shop/topics.ts';
import { FQN } from '../shop/namespace.ts';

/** Publishes the events of the orders; the data is checked by its DTO before it is sent. */
@Fqn(FQN.of('OrderProducer'))
@Producer()
export class OrderProducer {
  /** Publishes a placed order, in the call of the request that placed it. */
  @Publish(ORDER_PLACED)
  @Input(OrderPlacedDto)
  placed(data: OrderPlaced, options?: ProduceOptions): Promise<void> {
    return published(data, options);
  }
}
