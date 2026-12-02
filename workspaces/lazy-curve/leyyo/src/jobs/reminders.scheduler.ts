import { lazyEntry } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import type { NotificationsService } from '../areas/notifications.service.ts';

/** The service of the notifications unit, imported by the first run that asks for it. */
const notifications = lazyEntry<NotificationsService>('velo.shop.NotificationsService');

/**
 * Every ten minutes: the reminders of the bikes due back. The class is light, as its decorator runs
 * at start; the notifications service and nodemailer are a unit, resolved by the first run.
 */
@Scheduler({ pattern: '*/10 * * * *', description: 'the reminders of the bikes due back' })
export class RemindersScheduler extends BaseScheduler<{ result: string }> {
  /** Loads the unit on the first run, then runs its service. */
  override async run(): Promise<{ result: string }> {
    return { result: await (await notifications.get()).remind('rider@velo.example') };
  }
}
