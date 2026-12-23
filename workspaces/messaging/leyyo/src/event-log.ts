import { Injectable } from '@leyyo/core';

/** An order event as the stock listener received it, with the correlation id of its call. */
export interface SeenOrder {
  readonly orderId: string;
  readonly quantity: unknown;
  readonly correlationId: string | undefined;
}

/** A message that went to the dead letters, as the watcher of the dead letters read it. */
export interface DeadLetter {
  readonly topic: string;
  readonly data: unknown;
  readonly error: string | undefined;
  readonly attempts: string | undefined;
}

/** A shelf count as the count listener booked it: its partition and when (epoch milliseconds). */
export interface SeenCount {
  readonly countId: string;
  readonly partition: number | undefined;
  readonly atMs: number;
}

/** What the listeners of the shop saw; `GET /events/seen` answers it. */
@Injectable()
export class EventLog {
  /** The orders the stock listener handled. */
  readonly orders: SeenOrder[] = [];
  /** How often the workshop listener was called, per repair id. */
  readonly repairAttempts: Record<string, number> = {};
  /** The repairs the workshop listener planned. */
  readonly repairsPlanned: string[] = [];
  /** The dead letters of both topics. */
  readonly deadLetters: DeadLetter[] = [];
  /** The shelf counts the count listener booked, in the order it booked them. */
  readonly counts: SeenCount[] = [];
  /** When the count listener was called, per count id (epoch milliseconds). */
  readonly countAttempts: Record<string, number[]> = {};
}
