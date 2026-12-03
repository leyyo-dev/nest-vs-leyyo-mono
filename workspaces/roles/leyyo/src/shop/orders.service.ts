import { Inject, Injectable } from '@leyyo/core';
import { localEvents } from '@leyyo/app-events';
import { AuditService } from './audit.service.ts';
import { constructed } from './constructions.ts';
import { ORDER_PLACED } from './order-placed.event.ts';

/** One level below the handler; it never sees the request. */
@Injectable()
export class OrdersService {
  @Inject(AuditService)
  private accessor _audit!: AuditService;

  constructor() {
    constructed('OrdersService');
  }

  /** Whose orders these are, asked two levels deep. */
  mine(): string {
    return this._audit.who();
  }

  /** The same after a timer and a promise chain, as a slow store would answer. */
  later(): Promise<string> {
    return new Promise<void>((resolve) => {
      setTimeout(resolve, 20);
    })
      .then(() => Promise.resolve())
      .then(() => this._audit.who());
  }

  /** The same from a timer that fires after the answer was sent; the journal keeps what it saw. */
  afterAnswer(seen: string[]): void {
    setTimeout(() => {
      seen.push(this._audit.who());
    }, 150);
  }

  /** Places an order: the event tells the rest of the shop. */
  async place(id: string): Promise<void> {
    await localEvents.emit(ORDER_PLACED, { id });
  }
}
