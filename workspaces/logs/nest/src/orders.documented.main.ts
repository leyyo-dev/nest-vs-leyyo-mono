// The orders service with the built-in logger writing JSON, and the log calls as the "Logger"
// page of the docs writes them: the message first, the fields as the next argument.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { ConsoleLogger } from '@nestjs/common';
import { OrdersModule } from './orders/orders.module.ts';
import { fieldLog } from './shop/field-log.ts';

fieldLog.place = 'after-message';
await bootstrap(OrdersModule, (app) => {
  app.useLogger(new ConsoleLogger({ json: true }));
});
