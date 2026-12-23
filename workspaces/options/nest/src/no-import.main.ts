// The entry point: `forRootAsync` without `imports: [ConfigModule]`, the mistake of the
// "can't resolve dependencies" questions.
import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PriceService, PricesModule } from '@leyyo/nest-vs-leyyo-options-prices-nest';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { pricesAsync } from './prices.ts';

/** `GET /prices/city-e`. */
@Controller('prices')
class PriceController {
  constructor(private readonly _prices: PriceService) {}

  /** The price of one model. */
  @Get('city-e')
  price(): { price: number } {
    return { price: this._prices.price('city-e').price };
  }
}

/** The shop, the import of `ConfigModule` left out of the options. */
@Module({
  imports: [
    ConfigModule.forRoot(),
    PricesModule.forRootAsync({ inject: pricesAsync.inject, useFactory: pricesAsync.useFactory }),
  ],
  controllers: [PriceController],
})
class NoImportModule {}

await bootstrap(NoImportModule);
