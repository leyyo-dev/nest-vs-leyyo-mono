import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Bike } from './bike.entity.ts';
import { BikesController } from './bikes.controller.ts';
import { BikesService } from './bikes.service.ts';

/** The bikes of the shop. */
@Module({
  imports: [TypeOrmModule.forFeature([Bike])],
  controllers: [BikesController],
  providers: [BikesService],
})
export class BikesModule {}
