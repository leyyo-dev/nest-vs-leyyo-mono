import { Module } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { OrderLedger } from './order-ledger.ts';
import { OrdersController } from './orders.controller.ts';
import { PaymentGateway } from './payment-gateway.ts';

/**
 * The orders of the web shop, with the async providers of the ledger and the gateway; the gateway reads the ledger through
 * `ModuleRef` when it is used.
 */
@Module({
  controllers: [OrdersController],
  providers: [
    {
      provide: OrderLedger,
      useFactory: (gateway: PaymentGateway) => OrderLedger.open(gateway),
      inject: [PaymentGateway],
    },
    {
      provide: PaymentGateway,
      useFactory: (moduleRef: ModuleRef) =>
        PaymentGateway.connect(() => moduleRef.get(OrderLedger)),
      inject: [ModuleRef],
    },
  ],
})
export class AppModule {}
