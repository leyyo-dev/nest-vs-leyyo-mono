import {
  AuditLog,
  AuditLogModule,
  createAuditContextMiddleware,
} from '@nest-toolbox/typeorm-audit-log';
import { Module, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BikesController } from '../shop/bikes.controller.ts';
import { BikesService } from '../shop/bikes.service.ts';
import { databaseOf } from '../shop/database.ts';
import { LaterController } from '../shop/later.controller.ts';
import { StockJob } from '../shop/stock.job.ts';
import { AuditAuthGuard } from './audit-auth.guard.ts';
import { AuditedBike } from './audited-bike.entity.ts';
import { AuditedBikesService } from './audited-bikes.service.ts';
import { DataSourceTokenModule } from './data-source-token.module.ts';
import { HistoryController } from './history.controller.ts';

/**
 * The community row once it starts: the module of `app.module.ts` with the two changes the
 * published build of the package needs. `DataSourceTokenModule` gives it its `DataSource`, and the
 * middleware is made with `createAuditContextMiddleware` of the README's "Custom Context
 * Extraction", since Nest cannot construct `AuditContextMiddleware` either. The extractor has no
 * user to read: the guard names the user later.
 */
@Module({
  imports: [
    TypeOrmModule.forRoot(databaseOf([AuditedBike, AuditLog])),
    TypeOrmModule.forFeature([AuditedBike]),
    DataSourceTokenModule,
    AuditLogModule.forRoot({}),
    JwtModule.register({ global: true, secret: process.env['JWT_SECRET'] ?? '' }),
  ],
  controllers: [BikesController, HistoryController, LaterController],
  providers: [
    { provide: APP_GUARD, useClass: AuditAuthGuard },
    { provide: BikesService, useClass: AuditedBikesService },
    StockJob,
  ],
})
export class PatchedAuditAppModule implements NestModule {
  /** Opens the audit context of each call. */
  configure(consumer: MiddlewareConsumer): void {
    const middleware = createAuditContextMiddleware(() => ({}));
    consumer.apply(middleware.use.bind(middleware)).forRoutes('*');
  }
}
