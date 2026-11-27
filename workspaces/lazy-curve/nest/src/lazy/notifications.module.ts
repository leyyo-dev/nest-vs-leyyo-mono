import { Module } from '@nestjs/common';
import { NotificationsService } from '../areas/notifications.service.ts';

/** The notifications area, loaded by `LazyModuleLoader`; it has no controllers. */
@Module({ providers: [NotificationsService] })
export class NotificationsModule {}
