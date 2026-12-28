// The orders service with the built-in logger writing JSON, as the "Logger" page of the docs
// shows for production.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { ConsoleLogger } from '@nestjs/common';
import { OrdersModule } from './orders/orders.module.ts';

await bootstrap(OrdersModule, (app) => {
  app.useLogger(new ConsoleLogger({ json: true }));
});
