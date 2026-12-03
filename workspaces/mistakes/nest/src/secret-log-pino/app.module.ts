import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { LoginsController } from '../secret-log/logins.controller.ts';

/**
 * The shop with nestjs-pino; `SHOP_LOG_REDACT=true` adds pino's `redact` with the paths a team
 * would list.
 */
@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp:
        process.env['SHOP_LOG_REDACT'] === 'true'
          ? { redact: ['password', 'req.headers.authorization'] }
          : {},
    }),
  ],
  controllers: [LoginsController],
})
export class AppModule {}
