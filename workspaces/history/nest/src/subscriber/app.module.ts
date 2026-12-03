import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClsModule } from 'nestjs-cls';
import { Bike } from '../shop/bike.entity.ts';
import { BikesController } from '../shop/bikes.controller.ts';
import { BikesService } from '../shop/bikes.service.ts';
import { databaseOf } from '../shop/database.ts';
import { LaterController } from '../shop/later.controller.ts';
import { StockJob } from '../shop/stock.job.ts';
import { BikeHistory } from './bike-history.entity.ts';
import { BikeHistorySubscriber } from './bike-history.subscriber.ts';
import { ClsAuthGuard } from './cls-auth.guard.ts';
import { HistoryController } from './history.controller.ts';

/**
 * The row a team writes: a TypeORM subscriber keeps the history of the bikes, with the user of
 * the call from the store of `nestjs-cls` (its middleware opens the store of each call).
 */
@Module({
  imports: [
    TypeOrmModule.forRoot(databaseOf([Bike, BikeHistory])),
    TypeOrmModule.forFeature([Bike, BikeHistory]),
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- nestjs-cls declares its options as classes and documents them as object literals
    ClsModule.forRoot({ global: true, middleware: { mount: true } }),
    JwtModule.register({ global: true, secret: process.env['JWT_SECRET'] ?? '' }),
  ],
  controllers: [BikesController, HistoryController, LaterController],
  providers: [
    { provide: APP_GUARD, useClass: ClsAuthGuard },
    BikeHistorySubscriber,
    BikesService,
    StockJob,
  ],
})
export class SubscriberAppModule {}
