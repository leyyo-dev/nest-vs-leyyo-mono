import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { NotificationsService } from '../areas/notifications.service.ts';

/**
 * Every ten minutes: the reminders of the bikes due back, with its service (and nodemailer)
 * imported at the top.
 */
@Injectable()
export class RemindersJob {
  constructor(private readonly notifications: NotificationsService) {}

  /** Runs the service. */
  @Cron('*/10 * * * *', { name: 'reminders', waitForCompletion: true })
  async remind(): Promise<void> {
    await this.notifications.remind('rider@velo.example');
  }
}
