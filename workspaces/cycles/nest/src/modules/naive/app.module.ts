import { Module } from '@nestjs/common';
import { OrdersModule } from './orders.module.ts';
import { PaymentsModule } from './payments.module.ts';

/** The web shop: a feature module for the orders and one for the payments. */
@Module({ imports: [OrdersModule, PaymentsModule] })
export class AppModule {}
