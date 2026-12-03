import { Module } from '@nestjs/common';
import { BikesModule } from './bikes.module.ts';
import { StockModule } from './stock.module.ts';

/** The shop: the stock and the bikes, each a module. */
@Module({
  imports: [StockModule, BikesModule],
})
export class AppModule {}
