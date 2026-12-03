import { Config, ConfigKey, Field, Sealed } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The limits of an order (`LIMITS_*`), under `velo.shop.limits` at the config server. */
@Config(FQN.of('LimitsConfig'), { prefix: 'LIMITS', path: 'velo.shop.limits' })
export class LimitsConfig {
  /** `LIMITS_MAX_ITEMS`: the most items one order takes, 1 to 100. */
  @Field('leyyo.core.Integer')
  @ConfigKey({ validate: (v) => Number(v) >= 1 && Number(v) <= 100 })
  maxItems = 10;
  /** `LIMITS_MAX_WEIGHT_KG`: its listener fails, so a change of it is rolled back. */
  @Field('leyyo.core.Integer')
  @ConfigKey()
  maxWeightKg = 30;
  /** `LIMITS_MAX_PARCELS`: its listener never ends in time, so a change of it is rolled back. */
  @Field('leyyo.core.Integer')
  @ConfigKey()
  maxParcels = 3;
  /** `LIMITS_REGION`: where the shop ships from; never changes while running. */
  @Field('leyyo.core.PlainText')
  @ConfigKey()
  @Sealed()
  region = 'eu';
}
