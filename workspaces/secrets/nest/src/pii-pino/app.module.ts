import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { CustomersController } from '../pii/customers.controller.ts';
import { redactPathsOf } from './redact-paths.ts';

/** The shop with nestjs-pino; `SHOP_LOG_REDACT` picks the list of pino's `redact` paths. */
@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: { redact: redactPathsOf(process.env['SHOP_LOG_REDACT']) },
    }),
  ],
  controllers: [CustomersController],
})
export class AppModule {}
