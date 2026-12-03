import { Module } from '@nestjs/common';
import { StockService } from '../shop/stock.service.ts';

/** The stock of the web shop, for the modules that import it. */
@Module({
  providers: [StockService],
  exports: [StockService],
})
export class StockModule {}
