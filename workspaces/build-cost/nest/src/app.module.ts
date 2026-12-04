import { Module } from '@nestjs/common';
import { BikesModule } from './areas/bikes/bikes.module.js';
import { RentalsModule } from './areas/rentals/rentals.module.js';
import { PingController } from './ping.controller.js';

/**
 * The application: one module per feature area; written by commands/generate.cjs of the topic,
 * never by hand.
 */
@Module({
  imports: [BikesModule, RentalsModule],
  controllers: [PingController],
})
export class AppModule {}
