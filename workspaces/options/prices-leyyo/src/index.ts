import { Config, Field, Inject, Injectable, OnBootstrap, config, token } from '@leyyo/core';

/** What the application gives the price list (`PRICES_*`). */
@Config('nest-vs-leyyo.prices.PricesConfig', { prefix: 'PRICES' })
export class PricesConfig {
  /** `PRICES_CURRENCY`: the currency of every price. */
  @Field('leyyo.core.PlainText')
  currency!: string;
}

/** How often a price list connected in this process: the stand-in of a pool's connections. */
export const pricesConnections = { count: 0 };

/** The price list of the shop, a package of another team on `@leyyo/core`. */
@Injectable()
export class PriceService {
  /** Connects to the price list at the start. */
  @OnBootstrap()
  async connect(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 10));
    pricesConnections.count += 1;
  }

  /** The price of a model, in the currency of the config. */
  price(model: string): { model: string; price: number; currency: string } {
    return { model, price: model.length * 100, currency: config.get(PricesConfig).currency };
  }
}

/** A code value the application gives: how a price is rounded, e.g. `Math.ceil`. */
export const PRICE_ROUNDING = token<(price: number) => number>(
  'nest-vs-leyyo.prices.PriceRounding',
);

/** Prices of a third of the list price, rounded by the function of the application. */
@Injectable()
export class RoundedPrices {
  @Inject(PRICE_ROUNDING)
  private accessor _round!: (price: number) => number;

  /** The rounded third of the list price of a model. */
  price(model: string): { model: string; price: number } {
    return { model, price: this._round((model.length * 100) / 3) };
  }
}
