import { Controller, Get, Module, Param } from '@nestjs/common';
import { RoundedPrices, RoundingModule } from '@leyyo/nest-vs-leyyo-options-prices-nest';

/** `GET /rounded/:model`. */
@Controller()
export class RoundedController {
  constructor(private readonly _prices: RoundedPrices) {}

  /** The rounded price of a model. */
  @Get('rounded/:model')
  price(@Param('model') model: string): { model: string; price: number } {
    return this._prices.price(model);
  }
}

/** The shop: the rounding given as a function to `forRoot`. */
@Module({
  imports: [RoundingModule.forRoot({ round: Math.ceil })],
  controllers: [RoundedController],
})
export class RoundingShopModule {}

/** The shop: the module imported without `forRoot`, so without the function. */
@Module({ imports: [RoundingModule], controllers: [RoundedController] })
export class RoundingMissingShopModule {}
