// The async providers of the ledger and the gateway; the gateway reads the ledger when it is used.
import { container } from '@leyyo/core';
import { OrderLedger } from './order-ledger.ts';
import { PaymentGateway } from './payment-gateway.ts';

container.provide(OrderLedger, {
  useFactory: (gateway: PaymentGateway) => OrderLedger.open(gateway),
  deps: [PaymentGateway],
});
container.provide(PaymentGateway, {
  useFactory: () => PaymentGateway.connect(() => container.get(OrderLedger)),
});
