import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { PassedAuditService } from '../passed/passed-audit.service.ts';
import { PassedOrdersService } from '../passed/passed-orders.service.ts';
import { PassedController } from '../passed/passed.controller.ts';
import { AuthGuard } from '../shop/auth.guard.ts';
import { BikesController } from '../shop/bikes.controller.ts';
import { Journal } from '../shop/journal.ts';
import { LaterController } from '../shop/later.controller.ts';
import { ReportsController } from '../shop/reports.controller.ts';
import { RolesGuard } from '../shop/roles.guard.ts';
import { StaffController } from '../shop/staff.controller.ts';
import { AuditService } from './audit.service.ts';
import { OrderPlacedListener } from './order-placed.listener.ts';
import { OrdersService } from './orders.service.ts';
import { StockJob } from './stock.job.ts';
import { WhoController } from './who.controller.ts';

/**
 * The documented row: both guards for every route (`APP_GUARD`), and the current user from the
 * injected request (`Scope.REQUEST`). The key of the tokens is `JWT_SECRET` of the environment.
 */
@Module({
  imports: [
    JwtModule.register({ global: true, secret: process.env['JWT_SECRET'] ?? '' }),
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),
  ],
  controllers: [
    BikesController,
    LaterController,
    PassedController,
    ReportsController,
    StaffController,
    WhoController,
  ],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    AuditService,
    Journal,
    OrderPlacedListener,
    OrdersService,
    PassedAuditService,
    PassedOrdersService,
    StockJob,
  ],
})
export class AppModule {}
