import { Config, Field } from '@leyyo/core';
import { FQN } from './leyyo/namespace.ts';

/** The config of the shop (`SHOP_*`). */
@Config(FQN, { prefix: 'SHOP' })
export class ShopConfig {
  /** `SHOP_CURRENCY`: the currency of the prices. */
  @Field('leyyo.core.PlainText')
  currency = 'EUR';
}
