import { Controller, Get } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

/** `GET /notifications`: the notifications area (nodemailer). */
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the notifications module on the first call (cached after it), then asks its service. */
  @Get()
  async remind(): Promise<string> {
    const { NotificationsModule } = await import('./notifications.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => NotificationsModule);
    const { NotificationsService } = await import('../areas/notifications.service.js');
    return moduleRef.get(NotificationsService).remind('rider@velo.example');
  }
}
