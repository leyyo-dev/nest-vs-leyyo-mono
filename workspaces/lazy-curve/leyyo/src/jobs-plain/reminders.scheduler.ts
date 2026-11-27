import { container } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import { NotificationsService } from '../areas/notifications.service.ts';

/**
 * Every ten minutes: the reminders of the bikes due back. The plain way: the job imports its
 * service, and with it nodemailer, at the top, so both load at start with the class.
 */
@Scheduler({ pattern: '*/10 * * * *', description: 'the reminders of the bikes due back' })
export class RemindersScheduler extends BaseScheduler<{ result: string }> {
  /** Runs the service. */
  override async run(): Promise<{ result: string }> {
    return { result: await container.get(NotificationsService).remind('rider@velo.example') };
  }
}
