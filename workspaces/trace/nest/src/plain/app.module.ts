import { Module } from '@nestjs/common';
import { OrdersModule } from '../orders/orders.module.ts';

/** The shop with the logger and the exception filter of NestJS. */
@Module({
  imports: [OrdersModule],
})
export class AppModule {}
