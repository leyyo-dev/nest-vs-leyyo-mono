import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PriceService, PricesModule } from '@leyyo/nest-vs-leyyo-options-prices-nest';
import { PriceController, pricesAsync } from './prices.ts';

/** `GET /orders/quote`: a feature of the shop on the price list. */
@Controller('orders')
class OrdersController {
  constructor(private readonly _prices: PriceService) {}

  /** The price of the bike of an order. */
  @Get('quote')
  quote(): { price: number } {
    return { price: this._prices.price('city-e').price };
  }
}

/** Orders: imports the price list it uses, as a feature module of the documentation does. */
@Module({ imports: [PricesModule.forRootAsync(pricesAsync)], controllers: [OrdersController] })
class OrdersModule {}

/** The catalog: imports the price list it uses too. */
@Module({ imports: [PricesModule.forRootAsync(pricesAsync)], controllers: [PriceController] })
class CatalogModule {}

/** The shop with two features that each import the configured price list. */
@Module({ imports: [ConfigModule.forRoot(), OrdersModule, CatalogModule] })
export class TwoFeaturesModule {}
