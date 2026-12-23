import { EventEmitter } from 'node:events';

/** One order of the web shop, as the source of the feed emits it. */
export interface OrderEvent {
  text: string;
}

/**
 * The orders of the process, a source the server cannot pause (an event bus, a broker
 * subscription): `order` once per order. The probe reads how many listeners it holds.
 */
export const orderEvents = new EventEmitter<{ order: [OrderEvent] }>();
