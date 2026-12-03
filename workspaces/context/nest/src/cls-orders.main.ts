// Service A with nestjs-cls, the community package for a context without passing the request:
// its middleware for HTTP and GraphQL, its interceptor for the Kafka handler and the WebSocket
// gateway, `@UseCls()` for the job of the queue. What leaves the service is still written by hand.
import { bootstrapOrders } from './shop/bootstrap-orders.ts';
import { OrdersModule } from './cls/orders.module.ts';

await bootstrapOrders(OrdersModule);
