import { Injectable } from '@nestjs/common';
import { OnOutboxMessage, type OutboxHandlerContext } from '@nestjs/outbox';
import { TrailLog } from '../shop/trail-log.ts';

/** Packs the orders of the queue. */
@Injectable()
export class PackOrderHandler {
  constructor(private readonly trail: TrailLog) {}

  /** One try of a message; the id is read from the headers it was added with. */
  @OnOutboxMessage('orders.pack-order', { consumer: 'packing' })
  pack(_payload: unknown, ctx: OutboxHandlerContext): void {
    this.trail.add('orders.queue', {
      correlationId: ctx.message.headers['Correlation-Id'],
      language: ctx.message.headers['Accept-Language'],
    });
  }
}
