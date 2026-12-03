import { Config, Field, Url } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** Where BikeRemote sends its calls (`BIKE_REMOTE_*`). */
@Config(FQN, { prefix: 'BIKE_REMOTE' })
export class BikeRemoteConfig {
  /** `BIKE_REMOTE_BASE_URL`. */
  @Field('leyyo.core.PlainText')
  @Url()
  baseUrl!: string;
}
