import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Bike } from '../bikes/bike.entity.ts';
import { Rental } from '../rentals/rental.entity.ts';
import { LaterController } from './later.controller.ts';
import { LaterService } from './later.service.ts';

/** The routes added later. */
@Module({
  imports: [TypeOrmModule.forFeature([Bike, Rental])],
  controllers: [LaterController],
  providers: [LaterService],
})
export class LaterModule {}
