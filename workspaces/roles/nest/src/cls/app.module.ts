import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { ClsModule } from 'nestjs-cls';
import { BikesController } from '../shop/bikes.controller.ts';
import { Journal } from '../shop/journal.ts';
import { LaterController } from '../shop/later.controller.ts';
import { ReportsController } from '../shop/reports.controller.ts';
import { RolesGuard } from '../shop/roles.guard.ts';
import { StaffController } from '../shop/staff.controller.ts';
import { AuditService } from './audit.service.ts';
import { ClsAuthGuard } from './cls-auth.guard.ts';
import { OrderPlacedListener } from './order-placed.listener.ts';
import { OrdersService } from './orders.service.ts';
import { StockJob } from './stock.job.ts';
import { WhoController } from './who.controller.ts';

/**
 * The community row: the same guards for every route, and the current user in the store of
 * `nestjs-cls` (its middleware opens the store of each call), so every provider stays a singleton.
 */
@Module({
  imports: [
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- nestjs-cls declares its options as classes and documents them as object literals
    ClsModule.forRoot({ global: true, middleware: { mount: true } }),
    JwtModule.register({ global: true, secret: process.env['JWT_SECRET'] ?? '' }),
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),
  ],
  controllers: [
    BikesController,
    LaterController,
    ReportsController,
    StaffController,
    WhoController,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ClsAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    AuditService,
    Journal,
    OrderPlacedListener,
    OrdersService,
    StockJob,
  ],
})
export class ClsAppModule {}
