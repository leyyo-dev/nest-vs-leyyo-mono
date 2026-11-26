import { Controller, Get, Module } from '@nestjs/common';
import { NotificationsService } from '../areas/notifications.service.ts';

/** `GET /notifications`: a reminder mail. */
@Controller('notifications')
class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  /** Asks the service of the area. */
  @Get()
  remind(): string | Promise<string> {
    return this.notifications.remind('rider@velo.example');
  }
}

/** The notifications area, imported by the application module. */
@Module({ controllers: [NotificationsController], providers: [NotificationsService] })
export class NotificationsModule {}
