import { Controller, Get, Module, Param } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import {
  PriceService,
  PricesModule,
  pricesConnections,
} from '@leyyo/nest-vs-leyyo-options-prices-nest';

/** The options of the price list from the config, as the documentation of `forRootAsync` writes them. */
export const pricesAsync = {
  imports: [ConfigModule],
  inject: [ConfigService],
  /** The options, read from the config. */
  useFactory: (configService: ConfigService) => ({
    currency: configService.getOrThrow<string>('PRICES_CURRENCY'),
  }),
};

/** `GET /prices/:model` and `GET /probe/connections`. */
@Controller()
export class PriceController {
  constructor(private readonly _prices: PriceService) {}

  /** The price of a model. */
  @Get('prices/:model')
  price(@Param('model') model: string): { model: string; price: number; currency: string } {
    return this._prices.price(model);
  }

  /** How often the price list connected. */
  @Get('probe/connections')
  connections(): { count: number } {
    return { count: pricesConnections.count };
  }
}

/** The shop: the price list configured once at the root. */
@Module({
  imports: [ConfigModule.forRoot(), PricesModule.forRootAsync(pricesAsync)],
  controllers: [PriceController],
})
export class ShopModule {}
