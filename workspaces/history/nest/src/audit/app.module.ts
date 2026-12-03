import { AuditContextMiddleware, AuditLog, AuditLogModule } from '@nest-toolbox/typeorm-audit-log';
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
import { HistoryController } from './history.controller.ts';

/**
 * The community row: `@nest-toolbox/typeorm-audit-log` as its README sets it up, its middleware
 * for every route and `@Auditable()` on the entity.
 */
@Module({
  imports: [
    TypeOrmModule.forRoot(databaseOf([AuditedBike, AuditLog])),
    TypeOrmModule.forFeature([AuditedBike]),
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
export class AuditAppModule implements NestModule {
  /** The middleware of the package opens the audit context of each call. */
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(AuditContextMiddleware).forRoutes('*');
  }
}
