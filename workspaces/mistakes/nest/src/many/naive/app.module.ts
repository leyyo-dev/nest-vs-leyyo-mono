import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validate } from '../env.validation.ts';
import { ShopController } from '../shop.controller.ts';

/** The shop with five mistakes: three keys of the environment (the run's), `StockService` in no `providers`, and the conflict in the controller. */
@Module({
  imports: [ConfigModule.forRoot({ validate })],
  controllers: [ShopController],
  providers: [],
})
export class AppModule {}
