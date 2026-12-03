import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { DeadlineController } from './quotes/deadline.controller.ts';
import { QuotesController } from './quotes/quotes.controller.ts';
import { RunsController } from './quotes/runs.controller.ts';
import { StockCountService } from './quotes/stock-count.service.ts';
import { WarehouseClient } from './warehouse/warehouse.client.ts';

/** The quote desk; the warehouse service is at `WAREHOUSE_BASE_URL`. */
@Module({
  imports: [
    HttpModule.register({
      baseURL: process.env['WAREHOUSE_BASE_URL'] ?? 'http://127.0.0.1:7263',
      timeout: 5000,
    }),
  ],
  controllers: [QuotesController, DeadlineController, RunsController],
  providers: [WarehouseClient, StockCountService],
})
export class AppModule {}
