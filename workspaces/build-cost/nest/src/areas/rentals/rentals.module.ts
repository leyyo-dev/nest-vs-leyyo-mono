import { Module } from '@nestjs/common';
import { RentalsController } from './rentals.controller.js';
import { RentalsService } from './rentals.service.js';

/** The rentals of the shop. */
@Module({
  controllers: [RentalsController],
  providers: [RentalsService],
})
export class RentalsModule {}
