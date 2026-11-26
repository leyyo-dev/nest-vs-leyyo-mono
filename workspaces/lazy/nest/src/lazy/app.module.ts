import { Module } from '@nestjs/common';
import { PingController } from '../ping.controller.ts';
import { AdminController } from './admin.controller.ts';
import { BillingController } from './billing.controller.ts';
import { NotificationsController } from './notifications.controller.ts';
import { RentalsController } from './rentals.controller.ts';
import { ReportsController } from './reports.controller.ts';

/**
 * The application with no feature module imported: a lazily loaded module cannot register
 * controllers, so the controllers stay here and load their module through `LazyModuleLoader`.
 */
@Module({
  controllers: [
    PingController,
    RentalsController,
    BillingController,
    ReportsController,
    NotificationsController,
    AdminController,
  ],
})
export class AppModule {}
