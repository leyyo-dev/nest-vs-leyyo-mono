import { Module } from '@nestjs/common';
import { OrdersService } from './orders.service.ts';
import { RefundsService } from './refunds.service.ts';
import { StockService } from './stock.service.ts';

/** The services of the web shop. */
@Module({
  providers: [OrdersService, RefundsService, StockService],
})
export class ShopModule {}
