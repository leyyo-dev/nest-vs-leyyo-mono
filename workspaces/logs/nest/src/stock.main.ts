// The stock service with the built-in logger writing JSON, as the "Logger" page of the docs shows
// for production.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { ConsoleLogger } from '@nestjs/common';
import { connectKafka } from './stock/kafka.ts';
import { StockModule } from './stock/stock.module.ts';

await bootstrap(StockModule, async (app) => {
  app.useLogger(new ConsoleLogger({ json: true }));
  await connectKafka(app);
});
