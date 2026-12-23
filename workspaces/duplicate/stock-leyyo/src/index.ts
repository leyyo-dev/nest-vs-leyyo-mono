import { Injectable, NotFoundError } from '@leyyo/core';

/** The stock of the shop, a package of another team that builds on `@leyyo/core`. */
@Injectable()
export class StockService {
  private readonly _stock = new Map([['city-e', 3]]);

  /** The bikes of a model in stock; a 404 for a model the shop has not. */
  count(model: string): number {
    const count = this._stock.get(model);
    if (count === undefined) {
      throw new NotFoundError({ entity: 'stock', id: model });
    }
    return count;
  }
}
