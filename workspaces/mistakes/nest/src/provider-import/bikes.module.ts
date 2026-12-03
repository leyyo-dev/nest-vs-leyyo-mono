import { Module } from '@nestjs/common';
import { BikesController } from './bikes.controller.ts';

/** The bikes of the web shop; the mistake: it does not import `StockModule`. */
@Module({
  controllers: [BikesController],
})
export class BikesModule {}
