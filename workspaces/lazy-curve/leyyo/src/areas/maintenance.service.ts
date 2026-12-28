import { Fqn, Injectable } from '@leyyo/core';
import { Cron } from 'croner';
import { FQN } from '../leyyo/namespace.ts';

/** The maintenance plan of the bikes, its next slot found with croner. */
@Fqn(FQN)
@Injectable()
export class MaintenanceService {
  /** The next maintenance slot, every Monday at 07:00 in Izmir. */
  next(): string {
    const slot = new Cron('0 7 * * 1', { timezone: 'Europe/Istanbul' }).nextRun();
    return `next maintenance at ${slot?.toISOString() ?? '?'}`;
  }
}
