import { Module } from '@nestjs/common';
import { InventoryService } from './inventory.service.ts';
import { OrdersController } from './orders.controller.ts';
import { OrdersService } from './orders.service.ts';
import { PaymentsService } from './payments.service.ts';

/** The orders, the payments and the inventory of the web shop in one module. */
@Module({
  controllers: [OrdersController],
  providers: [InventoryService, OrdersService, PaymentsService],
})
export class AppModule {}
