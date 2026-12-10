import { Config, Field } from '@leyyo/core';
import { FQN } from './namespace.ts';

/** Where the shop keeps what it was given (`SHOP_*`). */
@Config(FQN.of('ShopConfig'), { prefix: 'SHOP' })
export class ShopConfig {
  /** `SHOP_VIDEO_DIR`: the folder of the videos a form brought. */
  @Field('leyyo.core.PlainText')
  videoDir = 'videos';
  /** `SHOP_CHUNK_DIR`: the folder of the chunked uploads on their way (their records and chunks). */
  @Field('leyyo.core.PlainText')
  chunkDir = 'chunks';
}
