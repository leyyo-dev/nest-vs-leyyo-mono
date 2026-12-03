// Service A as the documentation tells a team: a middleware reads or makes the `Correlation-Id`,
// and every handler hands the context of its request down to the services, which write it into
// each outgoing call, event, job and timer themselves.
import { bootstrapOrders } from './shop/bootstrap-orders.ts';
import { OrdersModule } from './hand/orders.module.ts';

await bootstrapOrders(OrdersModule);
