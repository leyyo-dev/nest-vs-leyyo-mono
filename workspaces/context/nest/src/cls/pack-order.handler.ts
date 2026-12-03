import { Injectable } from '@nestjs/common';
import { OnOutboxMessage, type OutboxHandlerContext } from '@nestjs/outbox';
import { ClsService, UseCls } from 'nestjs-cls';
import { ClsTrail } from './cls-trail.ts';
import type { ShopStore } from './shop-store.ts';

/** Packs the orders of the queue. */
@Injectable()
export class PackOrderHandler {
  constructor(
    private readonly trail: ClsTrail,
    private readonly cls: ClsService<ShopStore>,
  ) {}

  /**
   * One try of a message. No interceptor runs for it, so `@UseCls()` opens the store with the id
   * of the headers the message was added with, and the handler puts their language into it.
   */
  @OnOutboxMessage('orders.pack-order', { consumer: 'packing' })
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- nestjs-cls declares the options as a class and its documentation hands a literal
  @UseCls<[unknown, OutboxHandlerContext]>({
    generateId: true,
    idGenerator: (_payload, ctx) => ctx.message.headers['correlation-id'] ?? '',
  })
  pack(_payload: unknown, ctx: OutboxHandlerContext): Promise<void> {
    this.cls.set('language', ctx.message.headers['accept-language']);
    this.trail.note('orders.queue');
    return Promise.resolve();
  }
}
