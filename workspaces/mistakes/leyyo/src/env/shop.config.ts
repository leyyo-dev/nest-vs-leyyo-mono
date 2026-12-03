import { Config, Field } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** What the shop needs from its environment (`SHOP_*`). */
@Config(FQN.of('ShopConfig'), { prefix: 'SHOP' })
export class ShopConfig {
  /** `SHOP_CURRENCY`: the currency of the prices; it has no default, so the key is required. */
  @Field('leyyo.core.PlainText')
  currency!: string;
  /** `SHOP_MAX_ITEMS`: how many bikes one order may hold. */
  @Field('leyyo.core.Integer')
  maxItems!: number;
}
