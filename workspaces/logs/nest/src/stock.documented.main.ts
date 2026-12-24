// The stock service with the built-in logger writing JSON, and the log calls as the "Logger" page
// of the docs writes them: the message first, the fields as the next argument.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { ConsoleLogger } from '@nestjs/common';
import { fieldLog } from './shop/field-log.ts';
import { connectKafka } from './stock/kafka.ts';
import { StockModule } from './stock/stock.module.ts';

fieldLog.place = 'after-message';
await bootstrap(StockModule, async (app) => {
  app.useLogger(new ConsoleLogger({ json: true }));
  await connectKafka(app);
});
