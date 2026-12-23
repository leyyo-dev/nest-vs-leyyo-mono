import { Injectable, Module, NotFoundException } from '@nestjs/common';

/** The stock of the shop, a package of another team that builds on `@nestjs/common`. */
@Injectable()
export class StockService {
  private readonly _stock = new Map([['city-e', 3]]);

  /** The bikes of a model in stock; a 404 for a model the shop has not. */
  count(model: string): number {
    const count = this._stock.get(model);
    if (count === undefined) {
      throw new NotFoundException(`No stock of ${model}`);
    }
    return count;
  }
}

/** Gives the stock to the module that imports it. */
@Module({ providers: [StockService], exports: [StockService] })
export class StockModule {}
