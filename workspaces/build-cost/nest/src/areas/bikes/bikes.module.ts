import { Module } from '@nestjs/common';
import { BikesController } from './bikes.controller.js';
import { BikesService } from './bikes.service.js';

/** The bikes of the shop. */
@Module({
  controllers: [BikesController],
  providers: [BikesService],
})
export class BikesModule {}
