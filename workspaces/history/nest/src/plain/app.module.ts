import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthGuard } from '../shop/auth.guard.ts';
import { Bike } from '../shop/bike.entity.ts';
import { BikesController } from '../shop/bikes.controller.ts';
import { BikesService } from '../shop/bikes.service.ts';
import { databaseOf } from '../shop/database.ts';
import { LaterController } from '../shop/later.controller.ts';
import { StockJob } from '../shop/stock.job.ts';

/**
 * The documented row: TypeORM as the database chapter sets it up and the guard of the
 * authentication chapter; the entity carries the special columns of TypeORM and nothing else
 * keeps a history.
 */
@Module({
  imports: [
    TypeOrmModule.forRoot(databaseOf([Bike])),
    TypeOrmModule.forFeature([Bike]),
    JwtModule.register({ global: true, secret: process.env['JWT_SECRET'] ?? '' }),
  ],
  controllers: [BikesController, LaterController],
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }, BikesService, StockJob],
})
export class PlainAppModule {}
