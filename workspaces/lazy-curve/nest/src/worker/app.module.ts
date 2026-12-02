import { Module } from '@nestjs/common';
import { WorkerRunner } from '../workers/worker-runner.ts';
import { PingController } from '../ping.controller.ts';
import { RentalsController } from '../lazy/rentals.controller.ts';
import { CouponsController } from '../lazy/coupons.controller.ts';
import { ProfilesController } from '../lazy/profiles.controller.ts';
import { ContactsController } from '../lazy/contacts.controller.ts';
import { BillingController } from '../lazy/billing.controller.ts';
import { SignupController } from '../lazy/signup.controller.ts';
import { ReviewsController } from '../lazy/reviews.controller.ts';
import { SettingsController } from '../lazy/settings.controller.ts';
import { ReportsController } from './reports.controller.ts';
import { ConfigController } from '../lazy/config.controller.ts';
import { WebhooksController } from '../lazy/webhooks.controller.ts';
import { MaintenanceController } from '../lazy/maintenance.controller.ts';
import { NotificationsController } from '../lazy/notifications.controller.ts';
import { BackupsController } from '../lazy/backups.controller.ts';
import { CatalogController } from '../lazy/catalog.controller.ts';
import { EventsController } from '../lazy/events.controller.ts';
import { AdminController } from './admin.controller.ts';
import { LedgerController } from '../lazy/ledger.controller.ts';
import { LiveController } from '../lazy/live.controller.ts';
import { InventoryController } from '../lazy/inventory.controller.ts';

/**
 * The application of `LazyModuleLoader` (`../lazy/app.module.ts`), except that
 * reports and admin run in a `worker_threads` worker per call (`WorkerRunner`).
 */
@Module({
  controllers: [
    PingController,
    RentalsController,
    CouponsController,
    ProfilesController,
    ContactsController,
    BillingController,
    SignupController,
    ReviewsController,
    SettingsController,
    ReportsController,
    ConfigController,
    WebhooksController,
    MaintenanceController,
    NotificationsController,
    BackupsController,
    CatalogController,
    EventsController,
    AdminController,
    LedgerController,
    LiveController,
    InventoryController,
  ],
  providers: [WorkerRunner],
})
export class AppModule {}
