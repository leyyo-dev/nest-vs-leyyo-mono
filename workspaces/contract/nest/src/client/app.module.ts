import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { DeskController } from './desk.controller.ts';
import { StockClient } from './stock.client.ts';

/** The sales desk; the stock service is at `STOCK_REMOTE_BASE_URL`. */
@Module({
  imports: [
    HttpModule.register({
      baseURL: process.env['STOCK_REMOTE_BASE_URL'] ?? 'http://127.0.0.1:7262',
      timeout: 3000,
    }),
  ],
  controllers: [DeskController],
  providers: [StockClient],
})
export class AppModule {}
