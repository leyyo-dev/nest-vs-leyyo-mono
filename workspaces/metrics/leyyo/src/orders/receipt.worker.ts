import { Inject, Input, Output } from '@leyyo/core';
import { OnJob, Worker } from '@leyyo/queue';
import { Seen } from '../shop/seen.ts';
import { OrderPlacedDto } from './order.dto.ts';

/** Sends the receipt of an order; here it only counts the job. */
@Worker()
export class ReceiptWorker {
  @Inject(Seen)
  private accessor _seen!: Seen;

  /** One try of a job. */
  @OnJob('orders.send-receipt')
  @Input(OrderPlacedDto)
  @Output('undefined')
  send(): void {
    this._seen.jobs += 1;
  }
}
