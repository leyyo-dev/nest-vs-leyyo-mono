// The orders service with nestjs-pino as its logger, writing Elastic Common Schema.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { Module } from '@nestjs/common';
import { Logger, LoggerErrorInterceptor, LoggerModule } from 'nestjs-pino';
import { OrdersModule } from './orders/orders.module.ts';
import { pinoParamsOf } from './pino/pino-params.ts';

/** The orders service with nestjs-pino. */
@Module({ imports: [LoggerModule.forRoot(pinoParamsOf('orders-service')), OrdersModule] })
class PinoOrdersModule {}

await bootstrap(PinoOrdersModule, (app) => {
  app.useLogger(app.get(Logger));
  app.useGlobalInterceptors(new LoggerErrorInterceptor());
});
