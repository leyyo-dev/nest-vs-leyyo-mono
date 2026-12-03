import { Config, Field } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** Where the warehouse service is and how long a call waits for it (`WAREHOUSE_*`). */
@Config(FQN.of('WarehouseConfig'), { prefix: 'WAREHOUSE' })
export class WarehouseConfig {
  /** `WAREHOUSE_BASE_URL`: the address of the warehouse service. */
  @Field('leyyo.core.PlainText')
  baseUrl = 'http://127.0.0.1:7263';
  /** `WAREHOUSE_TIMEOUT_MS`: the longest wait for an answer. */
  @Field('leyyo.core.Integer')
  timeoutMs = 5000;
}
