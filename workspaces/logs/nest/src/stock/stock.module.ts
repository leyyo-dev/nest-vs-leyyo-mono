import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { OrderPlacedHandler } from './order-placed.handler.ts';
import { ShelfStore } from './shelf.store.ts';
import { StockCountService } from './stock-count.service.ts';
import { StockController } from './stock.controller.ts';

/** The stock service: the reservations, the handler of the placed orders and the stock count. */
@Module({
  imports: [ScheduleModule.forRoot()],
  controllers: [StockController, OrderPlacedHandler],
  providers: [ShelfStore, StockCountService],
})
export class StockModule {}
