import { Module } from '@nestjs/common';
import { PartShelfService } from './catalog/part-shelf.service.ts';
import { PartsController } from './catalog/parts.controller.ts';
import { OrdersController } from './orders/orders.controller.ts';
import { ProbeController } from './probe/probe.controller.ts';

/** The catalog and the orders of the shop. */
@Module({
  controllers: [PartsController, OrdersController, ProbeController],
  providers: [PartShelfService],
})
export class AppModule {}
