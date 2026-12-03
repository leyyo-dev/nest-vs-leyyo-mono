import { Module } from '@nestjs/common';
import { StockService } from '../shop/stock.service.ts';
import { BikesController } from './bikes.controller.ts';

/** The shop with no mistake in it. */
@Module({
  controllers: [BikesController],
  providers: [StockService],
})
export class AppModule {}
