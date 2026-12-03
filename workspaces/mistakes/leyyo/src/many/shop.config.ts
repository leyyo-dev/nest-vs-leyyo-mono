import { Config, Field, Port } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** What the shop needs from its environment (`SHOP_*`); no field has a default. */
@Config(FQN.of('ShopConfig'), { prefix: 'SHOP' })
export class ShopConfig {
  /** `SHOP_CURRENCY`: the currency of the prices. */
  @Field('leyyo.core.PlainText')
  currency!: string;
  /** `SHOP_MAX_ITEMS`: how many bikes one order may hold. */
  @Field('leyyo.core.Integer')
  maxItems!: number;
  /** `SHOP_STOCK_PORT`: the port of the stock system. */
  @Field('leyyo.core.Integer')
  @Port()
  stockPort!: number;
}
