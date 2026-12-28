import { Fqn, Injectable } from '@leyyo/core';
import { DateTime } from 'luxon';
import { FQN } from '../leyyo/namespace.ts';

/** The rental desk: when a bike is due back, with Luxon. */
@Fqn(FQN)
@Injectable()
export class RentalsService {
  /** The day a rental that starts at `start` (ISO, UTC) for `days` days is due back, in Izmir. */
  dueDate(start: string, days: number): string {
    const due = DateTime.fromISO(start, { zone: 'utc' }).setZone('Europe/Istanbul').plus({ days });
    return `due back on ${due.toISODate() ?? '?'}`;
  }
}
