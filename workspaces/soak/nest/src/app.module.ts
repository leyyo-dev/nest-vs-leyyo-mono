import { Module } from '@nestjs/common';
import { BikeShelfService } from './bikes/bike-shelf.service.ts';
import { BikesController } from './bikes/bikes.controller.ts';
import { ProbeController } from './probe/probe.controller.ts';

/** The small shop API: the bikes and the probe. */
@Module({
  controllers: [BikesController, ProbeController],
  providers: [BikeShelfService],
})
export class AppModule {}
