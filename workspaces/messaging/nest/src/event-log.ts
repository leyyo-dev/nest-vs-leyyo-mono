import { Injectable } from '@nestjs/common';

/** An order event as the stock handler received it, with the header names of its message. */
export interface SeenOrder {
  readonly orderId: string;
  readonly quantity: unknown;
  readonly headers: string[];
}

/** A shelf count as the count handler booked it: its partition and when (epoch milliseconds). */
export interface SeenCount {
  readonly countId: string;
  readonly partition: number;
  readonly atMs: number;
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
  /** The shelf counts the count handler booked, in the order it booked them. */
  readonly counts: SeenCount[] = [];
  /** When the count handler was called, per count id (epoch milliseconds). */
  readonly countAttempts: Record<string, number[]> = {};
}
