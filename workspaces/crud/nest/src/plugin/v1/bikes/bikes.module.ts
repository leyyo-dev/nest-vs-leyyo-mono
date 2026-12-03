import { Module } from '@nestjs/common';
import { BikesController } from './bikes.controller.ts';
import { BikesRepository } from './bikes.repository.ts';
import { BikesService } from './bikes.service.ts';

/** The bikes of the shop. */
@Module({
  controllers: [BikesController],
  providers: [BikesService, BikesRepository],
})
export class BikesModule {}
