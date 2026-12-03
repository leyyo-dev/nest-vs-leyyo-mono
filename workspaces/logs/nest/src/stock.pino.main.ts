// The stock service with nestjs-pino as its logger, writing Elastic Common Schema.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { Module } from '@nestjs/common';
import { Logger, LoggerErrorInterceptor, LoggerModule } from 'nestjs-pino';
import { pinoParamsOf } from './pino/pino-params.ts';
import { connectKafka } from './stock/kafka.ts';
import { StockModule } from './stock/stock.module.ts';

/** The stock service with nestjs-pino. */
@Module({ imports: [LoggerModule.forRoot(pinoParamsOf('stock-service')), StockModule] })
class PinoStockModule {}

await bootstrap(PinoStockModule, async (app) => {
  app.useLogger(app.get(Logger));
  app.useGlobalInterceptors(new LoggerErrorInterceptor());
  await connectKafka(app);
});
