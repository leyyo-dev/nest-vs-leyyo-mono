import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { StockService } from '../../shop/stock.service.ts';
import { validate } from '../env.validation.ts';
import { ShopController } from '../shop.controller.ts';

/** The five mistakes with `StockService` registered; the conflict in the controller is still there. */
@Module({
  imports: [ConfigModule.forRoot({ validate })],
  controllers: [ShopController],
  providers: [StockService],
})
export class AppModule {}
