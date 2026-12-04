import { Config, Field } from '@leyyo/core';
import { FQN } from './namespace.ts';

/** Where the shop keeps what it was given (`SHOP_*`). */
@Config(FQN.of('ShopConfig'), { prefix: 'SHOP' })
export class ShopConfig {
  /** `SHOP_VIDEO_DIR`: the folder of the videos a form brought. */
  @Field('leyyo.core.PlainText')
  videoDir = 'videos';
}
