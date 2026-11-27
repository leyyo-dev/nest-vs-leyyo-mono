import { Module } from '@nestjs/common';
import { PingController } from '../ping.controller.ts';
import { RentalsModule } from './rentals.module.ts';
import { CouponsModule } from './coupons.module.ts';
import { ProfilesModule } from './profiles.module.ts';
import { ContactsModule } from './contacts.module.ts';
import { BillingModule } from './billing.module.ts';
import { SignupModule } from './signup.module.ts';
import { ReviewsModule } from './reviews.module.ts';
import { SettingsModule } from './settings.module.ts';
import { ReportsModule } from './reports.module.ts';
import { ConfigModule } from './config.module.ts';
import { WebhooksModule } from './webhooks.module.ts';
import { MaintenanceModule } from './maintenance.module.ts';
import { NotificationsModule } from './notifications.module.ts';
import { BackupsModule } from './backups.module.ts';
import { CatalogModule } from './catalog.module.ts';
import { EventsModule } from './events.module.ts';
import { AdminModule } from './admin.module.ts';
import { LedgerModule } from './ledger.module.ts';
import { LiveModule } from './live.module.ts';
import { InventoryModule } from './inventory.module.ts';

/** The application with its twenty feature modules imported, as the documentation sets them up. */
@Module({
  imports: [
    RentalsModule,
    CouponsModule,
    ProfilesModule,
    ContactsModule,
    BillingModule,
    SignupModule,
    ReviewsModule,
    SettingsModule,
    ReportsModule,
    ConfigModule,
    WebhooksModule,
    MaintenanceModule,
    NotificationsModule,
    BackupsModule,
    CatalogModule,
    EventsModule,
    AdminModule,
    LedgerModule,
    LiveModule,
    InventoryModule,
  ],
  controllers: [PingController],
})
export class AppModule {}
