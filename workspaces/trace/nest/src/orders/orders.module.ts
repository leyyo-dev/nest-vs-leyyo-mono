import { Module } from '@nestjs/common';
import { OrderService } from './order.service.ts';
import { OrdersController } from './orders.controller.ts';
import { StockStore } from './stock.store.ts';

/** The checkout: its controller, its service and the store of the stock. */
@Module({
  controllers: [OrdersController],
  providers: [OrderService, StockStore],
})
export class OrdersModule {}
