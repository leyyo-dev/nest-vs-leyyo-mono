import { Module } from '@nestjs/common';
import { PingController } from '../ping.controller.ts';
import { RentalsController } from './rentals.controller.ts';
import { CouponsController } from './coupons.controller.ts';
import { ProfilesController } from './profiles.controller.ts';
import { ContactsController } from './contacts.controller.ts';
import { BillingController } from './billing.controller.ts';
import { SignupController } from './signup.controller.ts';
import { ReviewsController } from './reviews.controller.ts';
import { SettingsController } from './settings.controller.ts';
import { ReportsController } from './reports.controller.ts';
import { ConfigController } from './config.controller.ts';
import { WebhooksController } from './webhooks.controller.ts';
import { MaintenanceController } from './maintenance.controller.ts';
import { NotificationsController } from './notifications.controller.ts';
import { BackupsController } from './backups.controller.ts';
import { CatalogController } from './catalog.controller.ts';
import { EventsController } from './events.controller.ts';
import { AdminController } from './admin.controller.ts';
import { LedgerController } from './ledger.controller.ts';
import { LiveController } from './live.controller.ts';
import { InventoryController } from './inventory.controller.ts';

/**
 * The application with no feature module imported: a lazily loaded module cannot register
 * controllers, so the controllers stay here and load their module through `LazyModuleLoader`.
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
})
export class AppModule {}
