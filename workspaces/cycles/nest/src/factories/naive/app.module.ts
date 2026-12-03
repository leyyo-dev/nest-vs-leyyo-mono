import { Module } from '@nestjs/common';
import { OrderLedger } from './order-ledger.ts';
import { OrdersController } from './orders.controller.ts';
import { PaymentGateway } from './payment-gateway.ts';

/**
 * The orders of the web shop, with the async providers of the ledger and the gateway; each factory injects the other.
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
      useFactory: (ledger: OrderLedger) => PaymentGateway.connect(ledger),
      inject: [OrderLedger],
    },
  ],
})
export class AppModule {}
