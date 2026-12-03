import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DATABASE } from '../database.ts';
import { Bike } from './bike.entity.ts';
import { BikesController } from './bikes.controller.ts';

/** Release 1: the code that still reads `price` and `color`. */
@Module({
  imports: [
    TypeOrmModule.forRoot({ ...DATABASE, entities: [Bike], synchronize: false }),
    TypeOrmModule.forFeature([Bike]),
  ],
  controllers: [BikesController],
})
export class ShopModule {}
