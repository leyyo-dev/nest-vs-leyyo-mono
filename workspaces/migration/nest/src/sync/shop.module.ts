import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DATABASE } from '../database.ts';
import { Bike } from './bike.entity.ts';
import { BikesController } from './bikes.controller.ts';

/** Release 2 with `synchronize: true` and the entity whose new columns have defaults. */
@Module({
  imports: [
    TypeOrmModule.forRoot({ ...DATABASE, entities: [Bike], synchronize: true }),
    TypeOrmModule.forFeature([Bike]),
  ],
  controllers: [BikesController],
})
export class DefaultsShopModule {}
