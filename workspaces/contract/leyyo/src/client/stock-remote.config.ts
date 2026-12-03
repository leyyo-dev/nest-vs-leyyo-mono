import { Config, Field } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** Where the stock service is (`STOCK_REMOTE_*`). */
@Config(FQN.of('StockRemoteConfig'), { prefix: 'STOCK_REMOTE' })
export class StockRemoteConfig {
  /** `STOCK_REMOTE_BASE_URL`: the address of the stock service. */
  @Field('leyyo.core.PlainText')
  baseUrl = 'http://127.0.0.1:7261';
}
