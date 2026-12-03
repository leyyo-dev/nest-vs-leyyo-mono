import { Module } from '@nestjs/common';
import { InventoryClientModule } from '@leyyo/nest-vs-leyyo-sdk-nest-inventory-sdk';
import { OrdersController } from './orders/orders.controller.ts';

/** The orders service; the inventory service is at `INVENTORY_REMOTE_BASE_URL`. */
@Module({
  imports: [
    InventoryClientModule.register({
      baseUrl: process.env['INVENTORY_REMOTE_BASE_URL'] ?? 'http://127.0.0.1:7262',
      timeoutMs: Number(process.env['INVENTORY_REMOTE_TIMEOUT_MS'] ?? 3000),
    }),
  ],
  controllers: [OrdersController],
})
export class AppModule {}
