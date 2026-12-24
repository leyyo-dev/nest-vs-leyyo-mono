import { Module, type DynamicModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { ChapterReportsController } from './chapter/chapter-reports.controller.ts';
import { RolesGuard } from './chapter/roles.guard.ts';
import { LocalLaterController, LocalReportsController } from './local/local.controllers.ts';
import { AuditService } from './shop/audit.service.ts';
import { BikesController } from './shop/bikes.controller.ts';
import { Journal } from './shop/journal.ts';
import { JwtAuth } from './shop/jwt-auth.provider.ts';
import { LaterController } from './shop/later.controller.ts';
import { OrderPlacedListener } from './shop/order-placed.listener.ts';
import { OrdersService } from './shop/orders.service.ts';
import { ReportsController } from './shop/reports.controller.ts';
import { ShopPolicy } from './shop/shop.policy.ts';
import { StaffController } from './shop/staff.controller.ts';
import { StockJob } from './shop/stock.job.ts';
import { WhoController } from './shop/who.controller.ts';

const SERVICES = [AuditService, Journal, JwtAuth, OrderPlacedListener, OrdersService, StockJob];

/** The module of the authentication package as its quick start writes it, with the issuer, audience and `typ` of the shop's tokens. */
const authenticationOf = (isGlobalGuard: boolean): DynamicModule =>
  AuthenticationModule.forRoot({
    accessToken: {
      key: process.env['JWT_SECRET'] ?? '',
      issuer: 'https://id.velo.example',
      audience: 'velo-shop',
      type: 'at+jwt',
    },
    // The shop issues no tokens, so it keeps no refresh tokens either.
    refreshToken: false,
    globalGuard: isGlobalGuard,
  });

/**
 * The row of the official packages: `@nestjs/authentication` (a `JwtBearerProvider`, the current
 * user from `AuthenticationContext`) and `@nestjs/authorization` (the abilities of `ShopPolicy`
 * through `@Can()`), both with their own global guards, as their docs set them up. The key is
 * `JWT_SECRET` of the environment.
 */
@Module({
  imports: [
    authenticationOf(true),
    AuthorizationModule.forRoot(),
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
  providers: [ShopPolicy, ...SERVICES],
})
export class AppModule {}

/**
 * Rules per controller: both global guards off, `@UseGuards(AuthenticationGuard,
 * AuthorizationGuard)` on the sales controller, none on a controller added later.
 */
@Module({
  imports: [authenticationOf(false), AuthorizationModule.forRoot({ globalGuard: false })],
  controllers: [BikesController, LocalReportsController, LocalLaterController],
  providers: [ShopPolicy, JwtAuth],
})
export class LocalAppModule {}

/**
 * The authentication package's quick start as it is (its own global guard) next to the
 * `RolesGuard` of the authorization chapter (`APP_GUARD`): the order in which the two run is not
 * the one written.
 */
@Module({
  imports: [authenticationOf(true)],
  controllers: [BikesController, LaterController, ChapterReportsController],
  providers: [{ provide: APP_GUARD, useClass: RolesGuard }, JwtAuth],
})
export class QuickStartAppModule {}
