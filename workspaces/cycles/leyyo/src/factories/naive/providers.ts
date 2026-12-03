// The async providers of the ledger and the gateway; each factory lists the other in its `deps`.
import { container } from '@leyyo/core';
import { OrderLedger } from './order-ledger.ts';
import { PaymentGateway } from './payment-gateway.ts';

container.provide(OrderLedger, {
  useFactory: (gateway: PaymentGateway) => OrderLedger.open(gateway),
  deps: [PaymentGateway],
});
container.provide(PaymentGateway, {
  useFactory: (ledger: OrderLedger) => PaymentGateway.connect(ledger),
  deps: [OrderLedger],
});
