import { Module } from '@nestjs/common';
import { StockService } from '../shop/stock.service.ts';
import { BikesController } from './bikes.controller.ts';

/** The shop; the mistake is in the controller. */
@Module({
  controllers: [BikesController],
  providers: [StockService],
})
export class AppModule {}
