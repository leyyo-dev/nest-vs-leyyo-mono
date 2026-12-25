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

/**
 * The price list configured once and exported, as the "Shared modules" and "Module re-exporting"
 * pages of the documentation write it: every feature imports this module, not `forRootAsync`.
 */
@Module({ imports: [PricesModule.forRootAsync(pricesAsync)], exports: [PricesModule] })
class CoreModule {}

/** Orders: imports the configured price list through the core module. */
@Module({ imports: [CoreModule], controllers: [OrdersController] })
class OrdersModule {}

/** The catalog: imports it the same way. */
@Module({ imports: [CoreModule], controllers: [PriceController] })
class CatalogModule {}

/** The shop with two features on one configured price list. */
@Module({ imports: [ConfigModule.forRoot(), OrdersModule, CatalogModule] })
export class TwoFeaturesOnceModule {}
