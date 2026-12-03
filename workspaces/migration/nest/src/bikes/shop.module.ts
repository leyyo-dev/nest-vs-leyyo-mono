import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DATABASE } from '../database.ts';
import { Bike } from './bike.entity.ts';
import { BikesController } from './bikes.controller.ts';

/** Release 2 on TypeORM as the database chapter of the NestJS documentation sets it up; the schema is the migrations' business. */
@Module({
  imports: [
    TypeOrmModule.forRoot({ ...DATABASE, entities: [Bike], synchronize: false }),
    TypeOrmModule.forFeature([Bike]),
  ],
  controllers: [BikesController],
})
export class ShopModule {}
