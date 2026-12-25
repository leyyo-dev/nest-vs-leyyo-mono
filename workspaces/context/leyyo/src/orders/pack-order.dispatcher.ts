import { Input, Fqn } from '@leyyo/core';
import { Dispatcher, Enqueue, enqueued } from '@leyyo/queue';
import { PackOrderDto, type PackOrder } from './pack-order.dto.ts';
import { FQN } from '../shop/namespace.ts';

/** Adds the packing of an order to the queue. */
@Fqn(FQN.of('PackOrderDispatcher'))
@Dispatcher()
export class PackOrderDispatcher {
  /** Answers the id of the job. */
  @Enqueue('orders.pack-order')
  @Input(PackOrderDto)
  pack(data: PackOrder): Promise<string> {
    return enqueued(data);
  }
}
