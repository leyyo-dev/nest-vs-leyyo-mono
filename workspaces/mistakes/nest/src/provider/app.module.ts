import { Module } from '@nestjs/common';
import { BikesController } from './bikes.controller.ts';

/** The mistake: `StockService` is in no `providers`. */
@Module({
  controllers: [BikesController],
  providers: [],
})
export class AppModule {}
