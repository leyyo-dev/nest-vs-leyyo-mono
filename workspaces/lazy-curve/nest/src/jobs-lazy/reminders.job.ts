import { Injectable } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';
import { Cron } from '@nestjs/schedule';

/**
 * Every ten minutes: the reminders of the bikes due back; the run loads the notifications module
 * (and nodemailer) through `LazyModuleLoader`.
 */
@Injectable()
export class RemindersJob {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the module on the first run (cached after it), then runs its service. */
  @Cron('*/10 * * * *', { name: 'reminders', waitForCompletion: true })
  async remind(): Promise<void> {
    const { NotificationsModule } = await import('../lazy/notifications.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => NotificationsModule);
    const { NotificationsService } = await import('../areas/notifications.service.js');
    await moduleRef.get(NotificationsService).remind('rider@velo.example');
  }
}
