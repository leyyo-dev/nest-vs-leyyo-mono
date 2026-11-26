import { Injectable } from '@nestjs/common';

/** An order event as the stock handler received it, with the header names of its message. */
export interface SeenOrder {
  readonly orderId: string;
  readonly quantity: unknown;
  readonly headers: string[];
}

/** What the event handlers of the shop saw; `GET /events/seen` answers it. */
@Injectable()
export class EventLog {
  /** The orders the stock handler handled. */
  readonly orders: SeenOrder[] = [];
  /** How often the workshop handler was called, per repair id. */
  readonly repairAttempts: Record<string, number> = {};
  /** The repairs the workshop handler planned. */
  readonly repairsPlanned: string[] = [];
}
