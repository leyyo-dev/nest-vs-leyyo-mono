import { Config, Field } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The sale of a bike (`SALE_*`). */
@Config(FQN.of('SaleConfig'), { prefix: 'SALE' })
export class SaleConfig {
  /**
   * `SALE_PAUSE_MS`: how long a sale takes between its read and its write, standing for the work
   * a real handler does there (the till, a price rule); 0 by default.
   */
  @Field('leyyo.core.Integer')
  pauseMs = 0;
}
