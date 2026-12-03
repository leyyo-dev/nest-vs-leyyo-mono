import { Inject, Input, Output } from '@leyyo/core';
import { OnJob, Worker } from '@leyyo/queue';
import { Trail } from '../shop/trail.ts';
import { PackOrderDto } from './pack-order.dto.ts';

/** Packs the orders of the queue. */
@Worker()
export class PackOrderWorker {
  @Inject(Trail)
  private accessor _trail!: Trail;

  /** One try of a job. */
  @OnJob('orders.pack-order')
  @Input(PackOrderDto)
  @Output('undefined')
  pack(): void {
    this._trail.note('orders.queue');
  }
}
