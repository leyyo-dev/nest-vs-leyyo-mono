import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller.ts';
import { UsageController } from './usage.controller.ts';

/** The orders and the two test-only routes. */
@Module({
  controllers: [OrdersController, UsageController],
})
export class AppModule {}
