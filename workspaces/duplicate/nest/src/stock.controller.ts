import { Controller, Get, Module, Param } from '@nestjs/common';
import { StockModule, StockService } from '@leyyo/nest-vs-leyyo-duplicate-stock-nest';

/** `GET /stock/:model`: the stock of a model, read through the package of the other team. */
@Controller('stock')
class StockController {
  constructor(private readonly _stock: StockService) {}

  /** The bikes of a model in stock. */
  @Get(':model')
  count(@Param('model') model: string): { model: string; count: number } {
    return { model, count: this._stock.count(model) };
  }
}

/** The shop: its own controller on the stock package. */
@Module({ imports: [StockModule], controllers: [StockController] })
export class ShopModule {}
