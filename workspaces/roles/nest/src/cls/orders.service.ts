import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { constructed } from '../shop/constructions.ts';
import { AuditService } from './audit.service.ts';

/** One level below the handler; it never sees the request. */
@Injectable()
export class OrdersService {
  constructor(
    private readonly audit: AuditService,
    private readonly eventEmitter: EventEmitter2,
  ) {
    constructed('OrdersService');
  }

  /** Whose orders these are, asked two levels deep. */
  mine(): string {
    return this.audit.who();
  }

  /** The same after a timer and a promise chain, as a slow store would answer. */
  later(): Promise<string> {
    return new Promise<void>((resolve) => {
      setTimeout(resolve, 20);
    })
      .then(() => Promise.resolve())
      .then(() => this.audit.who());
  }

  /** The same from a timer that fires after the answer was sent. */
  afterAnswer(seen: string[]): void {
    setTimeout(() => {
      seen.push(this.audit.who());
    }, 150);
  }

  /** Places an order: the event tells the rest of the shop. */
  async place(id: string): Promise<void> {
    await this.eventEmitter.emitAsync('order.placed', { id });
  }
}
