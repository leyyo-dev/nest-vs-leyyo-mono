import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Rental } from './rental.entity.ts';
import { RentalsController } from './rentals.controller.ts';
import { RentalsService } from './rentals.service.ts';

/** The rentals of the shop. */
@Module({
  imports: [TypeOrmModule.forFeature([Rental])],
  controllers: [RentalsController],
  providers: [RentalsService],
})
export class RentalsModule {}
