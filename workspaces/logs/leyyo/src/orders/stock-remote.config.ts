import { Config, Field } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** Where the stock service is and how long a call waits for it (`STOCK_REMOTE_*`). */
@Config(FQN.of('StockRemoteConfig'), { prefix: 'STOCK_REMOTE' })
export class StockRemoteConfig {
  /** `STOCK_REMOTE_BASE_URL`: the address of the stock service. */
  @Field('leyyo.core.PlainText')
  baseUrl = 'http://127.0.0.1:7264';
  /** `STOCK_REMOTE_TIMEOUT_MS`: the longest wait for an answer. */
  @Field('leyyo.core.Integer')
  timeoutMs = 3000;
}
