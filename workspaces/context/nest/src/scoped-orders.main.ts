// Service A with `Scope.REQUEST`, the documented way to reach the request below a handler: a
// request-scoped provider reads the context from `@Inject(REQUEST)`. Only the hops of nvl-16:
// the handler's service, the HTTP call to the stock service and its event on Kafka.
import { bootstrapOrders } from './shop/bootstrap-orders.ts';
import { OrdersModule } from './scoped/orders.module.ts';

await bootstrapOrders(OrdersModule);
