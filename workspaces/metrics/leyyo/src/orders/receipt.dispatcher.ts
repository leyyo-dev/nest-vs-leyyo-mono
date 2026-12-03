import { Input } from '@leyyo/core';
import { Dispatcher, Enqueue, enqueued } from '@leyyo/queue';
import { OrderPlacedDto } from './order.dto.ts';

/** Adds the receipt of an order to the queue. */
@Dispatcher()
export class ReceiptDispatcher {
  /** Answers the id of the job. */
  @Enqueue('orders.send-receipt')
  @Input(OrderPlacedDto)
  sendReceipt(data: OrderPlacedDto): Promise<string> {
    return enqueued(data);
  }
}
