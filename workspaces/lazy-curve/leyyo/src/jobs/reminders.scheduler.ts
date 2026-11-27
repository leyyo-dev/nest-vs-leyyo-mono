import { catalog, container } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import type { NotificationsService } from '../areas/notifications.service.ts';

/**
 * Every ten minutes: the reminders of the bikes due back. The class is light, as its decorator runs
 * at start; the notifications service and nodemailer are a unit, resolved by the first run.
 */
@Scheduler({ pattern: '*/10 * * * *', description: 'the reminders of the bikes due back' })
export class RemindersScheduler extends BaseScheduler<{ result: string }> {
  /** Resolves the service of the unit, then runs it. */
  override async run(): Promise<{ result: string }> {
    const service = (await catalog.resolve(
      'velo.shop.NotificationsService',
    )) as typeof NotificationsService;
    return { result: await container.get(service).remind('rider@velo.example') };
  }
}
