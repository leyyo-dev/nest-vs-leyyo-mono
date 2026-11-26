import { Module } from '@nestjs/common';
import { PingController } from '../ping.controller.ts';
import { AdminModule } from './admin.module.ts';
import { BillingModule } from './billing.module.ts';
import { NotificationsModule } from './notifications.module.ts';
import { RentalsModule } from './rentals.module.ts';
import { ReportsModule } from './reports.module.ts';

/** The application with its five feature modules imported, as the documentation sets them up. */
@Module({
  imports: [RentalsModule, BillingModule, ReportsModule, NotificationsModule, AdminModule],
  controllers: [PingController],
})
export class AppModule {}
