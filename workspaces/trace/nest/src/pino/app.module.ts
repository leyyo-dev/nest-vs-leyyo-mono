import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { OrdersModule } from '../orders/orders.module.ts';
import { pinoOptionsOf } from './pino-options.ts';

/** The shop with nestjs-pino as its logger. */
@Module({
  imports: [LoggerModule.forRoot(pinoOptionsOf(process.env['SHOP_PINO'])), OrdersModule],
})
export class AppModule {}
