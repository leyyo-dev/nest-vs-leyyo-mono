import { Module } from '@nestjs/common';
import { StockService } from '../shop/stock.service.ts';
import { BikesController } from '../baseline/bikes.controller.ts';
import { DiscountsModule } from './plugin/discounts.module.ts';

/** The shop and the plugin of the discounts. */
@Module({
  imports: [DiscountsModule],
  controllers: [BikesController],
  providers: [StockService],
})
export class AppModule {}
