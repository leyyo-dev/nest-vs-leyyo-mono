import { Module } from '@nestjs/common';
import { OrdersController } from './orders/orders.controller';

/** The orders service; the inventory service is at `INVENTORY_REMOTE_BASE_URL`. */
@Module({ controllers: [OrdersController] })
export class AppModule {}
