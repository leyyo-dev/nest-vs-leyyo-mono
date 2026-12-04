import { Config, Field } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** Where the warehouse service is and how the shop protects itself from it (`WAREHOUSE_*`). */
@Config(FQN.of('WarehouseConfig'), { prefix: 'WAREHOUSE' })
export class WarehouseConfig {
  /** `WAREHOUSE_BASE_URL`: the address of the warehouse service. */
  @Field('leyyo.core.PlainText')
  baseUrl = 'http://127.0.0.1:7263';
  /** `WAREHOUSE_TIMEOUT_MS`: the longest wait for an answer, per try. */
  @Field('leyyo.core.Integer')
  timeoutMs = 2000;
  /** `WAREHOUSE_RETRY_DELAY_MS`: the wait before the second try; it doubles, spread at random. */
  @Field('leyyo.core.Integer')
  retryDelayMs = 200;
  /** `WAREHOUSE_OPEN_MS`: how long the open circuit fails calls before it lets trial calls through. */
  @Field('leyyo.core.Integer')
  openMs = 10_000;
}
