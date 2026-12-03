import { Config, Field } from '@leyyo/core';
import { FQN } from './namespace.ts';

/** Where the shop keeps what it was given (`SHOP_*`). */
@Config(FQN.of('ShopConfig'), { prefix: 'SHOP' })
export class ShopConfig {
  /** `SHOP_PHOTO_DIR`: the folder of the photos the shop keeps. */
  @Field('leyyo.core.PlainText')
  photoDir = 'photos';
}
