import { Config, Field } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** What the run sets of the shop (`SHOP_*`). */
@Config(FQN.of('ShopConfig'), { prefix: 'SHOP' })
export class ShopConfig {
  /** `SHOP_BODY_LIMIT_BYTES`: the largest JSON body; 0 leaves the default of `@leyyo/server`. */
  @Field('leyyo.core.Integer')
  bodyLimitBytes = 0;
}
